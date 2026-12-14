# Blender headless: natural motion for a mixamorig hero from free motion-capture libraries
#   100STYLE (Ian Mason, CC BY 4.0)        huggingface.co/datasets/codepawl/100style-glb   skeleton/ files
#   CMU Graphics Lab Motion Capture (free)  huggingface.co/datasets/codepawl/cmu-mocap-glb  skeleton/ files
# The skeleton naming is detected per file.
#
# Loops (walk, run, idle): the takes are long and wander around the capture room, so this
#   1. samples the source joints, removes the travel path and the turning (in place, facing -Y),
#   2. finds the steadiest stretch near a chosen speed and, inside it, the cut whose end pose best matches its start,
#   3. retargets the cut (world-space rest-delta method, as in retarget_mixamo.py),
#   4. blends the last frames into the first so the loop is seamless.
# One-shots (wave, handshake, pick up, sit): a time range, turned to face -Y and moved to the origin at its start.
# Each result replaces the target's clip of the same name; the other clips are kept.
#
# usage: blender -b -P retarget_mocap.py -- target.glb out.glb JOB [JOB ...]
#   loop:     Name=file.glb:min_s:max_s[:speed_percentile]      e.g. Walk=Neutral_FW_skeleton.glb:0.9:1.4:85
#   one-shot: Name=file.glb@t0-t1[~]                            e.g. Wave=141_16-wave-hello_skeleton.glb@0.2-2.4
#             (a trailing ~ blends the end back into the start, for a looping one-shot such as a seated idle;
#              a trailing ! keeps it on the spot, removing any steps taken)
import bpy, sys, math
import numpy as np
from mathutils import Matrix, Vector, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
TARGET, OUT, JOBS = argv[0], argv[1], argv[2:]
FPS = 30
P = "mixamorig:"
# target <- source (world-space rotations, so extra source spine bones are simply skipped)
PROFILES = {
  "100style": dict(
    MAP=[("Hips", "Hips"), ("Spine", "Chest"), ("Spine1", "Chest2"), ("Spine2", "Chest4"), ("Neck", "Neck"), ("Head", "Head"),
         ("LeftShoulder", "LeftCollar"), ("LeftArm", "LeftShoulder"), ("LeftForeArm", "LeftElbow"), ("LeftHand", "LeftWrist"),
         ("RightShoulder", "RightCollar"), ("RightArm", "RightShoulder"), ("RightForeArm", "RightElbow"), ("RightHand", "RightWrist"),
         ("LeftUpLeg", "LeftHip"), ("LeftLeg", "LeftKnee"), ("LeftFoot", "LeftAnkle"), ("LeftToeBase", "LeftToe"),
         ("RightUpLeg", "RightHip"), ("RightLeg", "RightKnee"), ("RightFoot", "RightAnkle"), ("RightToeBase", "RightToe")],
    # source bone -> the joint its rest direction points to (BVH-style bones all point +Z in the import)
    CHILD={"LeftCollar": "LeftShoulder", "LeftShoulder": "LeftElbow", "LeftElbow": "LeftWrist", "LeftWrist": "LeftWrist_end",
           "RightCollar": "RightShoulder", "RightShoulder": "RightElbow", "RightElbow": "RightWrist", "RightWrist": "RightWrist_end",
           "LeftHip": "LeftKnee", "LeftKnee": "LeftAnkle", "LeftAnkle": "LeftToe", "LeftToe": "LeftToe_end",
           "RightHip": "RightKnee", "RightKnee": "RightAnkle", "RightAnkle": "RightToe", "RightToe": "RightToe_end"},
    HIPS=("LeftHip", "RightHip"),
    FEAT=["LeftWrist", "RightWrist", "LeftAnkle", "RightAnkle", "LeftKnee", "RightKnee", "LeftElbow", "RightElbow", "Head"]),
  "cmu": dict(
    MAP=[("Hips", "root"), ("Spine", "lowerback"), ("Spine1", "upperback"), ("Spine2", "thorax"), ("Neck", "lowerneck"), ("Head", "head"),
         ("LeftShoulder", "lclavicle"), ("LeftArm", "lhumerus"), ("LeftForeArm", "lradius"), ("LeftHand", "lwrist"),
         ("RightShoulder", "rclavicle"), ("RightArm", "rhumerus"), ("RightForeArm", "rradius"), ("RightHand", "rwrist"),
         ("LeftUpLeg", "lfemur"), ("LeftLeg", "ltibia"), ("LeftFoot", "lfoot"), ("LeftToeBase", "ltoes"),
         ("RightUpLeg", "rfemur"), ("RightLeg", "rtibia"), ("RightFoot", "rfoot"), ("RightToeBase", "rtoes")],
    CHILD={"lclavicle": "lhumerus", "lhumerus": "lradius", "lradius": "lwrist", "lwrist": "lhand",
           "rclavicle": "rhumerus", "rhumerus": "rradius", "rradius": "rwrist", "rwrist": "rhand",
           "lfemur": "ltibia", "ltibia": "lfoot", "lfoot": "ltoes", "ltoes": "ltoes_end",
           "rfemur": "rtibia", "rtibia": "rfoot", "rfoot": "rtoes", "rtoes": "rtoes_end"},
    HIPS=("lfemur", "rfemur"),
    FEAT=["lwrist", "rwrist", "lfoot", "rfoot", "ltibia", "rtibia", "lradius", "rradius", "head"]),
}
ALIGN = {"LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand", "RightShoulder", "RightArm", "RightForeArm", "RightHand",
         "LeftUpLeg", "LeftLeg", "LeftFoot", "RightUpLeg", "RightLeg", "RightFoot"}

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; vl = bpy.context.view_layer
sc.render.fps = FPS; sc.render.fps_base = 1   # before any import: keys convert seconds <-> frames at this rate
bpy.ops.import_scene.gltf(filepath=TARGET)
T = next(o for o in sc.objects if o.type == 'ARMATURE')
for pb in T.pose.bones: pb.rotation_mode = 'QUATERNION'
T.animation_data_create()
# the importer names each clip '<clip>_<armature>'; give them back their game names
for a in list(bpy.data.actions):
    if a.name.endswith('_' + T.name): a.name = a.name[:-len(T.name) - 1]

def rest_world(arm, n): return arm.matrix_world @ arm.data.bones[n].matrix_local
def pose_world(arm, n): return arm.matrix_world @ arm.pose.bones[n].matrix
T_rest = {t: rest_world(T, P + t) for t, _ in PROFILES["cmu"]["MAP"]}
def t_dir(t):
    b = T.data.bones[P + t]; return (T.matrix_world.to_3x3() @ (b.tail_local - b.head_local)).normalized()

def yaw_q(a): return Quaternion((0, 0, 1), a)

for job in JOBS:
    name, spec = job.split("=", 1)
    oneshot = "@" in spec
    if oneshot:
        src_file, rng = spec.split("@"); blend_end = "~" in rng; in_place = "!" in rng
        t0, t1 = map(float, rng.rstrip("~!").split("-"))
        pct = 50; lo = hi = 0
    else:
        parts = spec.split(":"); src_file, lo, hi = parts[0], float(parts[1]), float(parts[2])
        pct = float(parts[3]) if len(parts) > 3 else 50   # aim for a stretch at this percentile of the take's speed
        blend_end = True; in_place = True
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=src_file)
    new = [o for o in bpy.data.objects if o not in before]
    S = next(o for o in new if o.type == 'ARMATURE')
    prof = PROFILES["cmu" if "lfemur" in S.data.bones else "100style"]
    MAP, CHILD, FEAT, HIPS = prof["MAP"], prof["CHILD"], prof["FEAT"], prof["HIPS"]
    SRC = dict(MAP)
    act = S.animation_data.action
    f0, f1 = int(math.ceil(act.frame_range[0])), int(act.frame_range[1])
    S_rest = {s: rest_world(S, s) for _, s in MAP}
    jpos = lambda n: (S.matrix_world @ S.data.bones[n].head_local)
    CORR = {t: (t_dir(t).rotation_difference((jpos(CHILD[s]) - jpos(s)).normalized()) if t in ALIGN else Quaternion()) for t, s in MAP}
    leg = (T_rest["LeftUpLeg"].translation.z - T_rest["LeftFoot"].translation.z) / (S_rest[SRC["LeftUpLeg"]].translation.z - S_rest[SRC["LeftFoot"]].translation.z)
    hips_src = SRC["Hips"]

    # ---- 1. sample: hips path, facing and feature joints
    N = f1 - f0 + 1
    hips = np.zeros((N, 3)); feat = np.zeros((N, len(FEAT), 3)); fwd = np.zeros((N, 2))
    for i in range(N):
        sc.frame_set(f0 + i)
        hips[i] = pose_world(S, hips_src).translation
        for k, n in enumerate(FEAT): feat[i, k] = pose_world(S, n).translation
        l, r = pose_world(S, HIPS[0]).translation, pose_world(S, HIPS[1]).translation
        side = np.array([l.x - r.x, l.y - r.y]); side /= np.linalg.norm(side) + 1e-9
        fwd[i] = [side[1], -side[0]]   # rest: left hip at +X, facing -Y
    locomotion = not oneshot and hi < 3
    win = max(3, int(FPS * (1.1 if locomotion else 2.0)))
    win = min(win, max(3, N // 2))
    ker = np.ones(win) / win
    sm = lambda a: np.convolve(np.pad(a, (win // 2, win - 1 - win // 2), mode='edge'), ker, mode='valid')
    path = np.stack([sm(hips[:, 0]), sm(hips[:, 1])], 1)
    fwd_s = np.stack([sm(fwd[:, 0]), sm(fwd[:, 1])], 1); fwd_s /= np.linalg.norm(fwd_s, axis=1, keepdims=True) + 1e-9
    head = np.arctan2(fwd_s[:, 0], -fwd_s[:, 1])          # yaw that took -Y to the facing
    vel = np.gradient(path, axis=0) * FPS; speed = np.linalg.norm(vel, axis=1)
    turn = np.abs(np.gradient(np.unwrap(head))) * FPS
    c, s_ = np.cos(-head), np.sin(-head)
    rel = feat.copy(); rel[:, :, 0] -= path[:, None, 0]; rel[:, :, 1] -= path[:, None, 1]
    x, y = rel[:, :, 0].copy(), rel[:, :, 1].copy()
    rel[:, :, 0] = c[:, None] * x - s_[:, None] * y; rel[:, :, 1] = s_[:, None] * x + c[:, None] * y
    vrel = np.gradient(rel, axis=0)

    # ---- 2. choose the frames
    clip_speed = 0.0
    if oneshot:
        st, en = max(0, int(t0 * FPS)), min(N - 1, int(t1 * FPS))
    else:
        a_len, b_len = int(lo * FPS), int(hi * FPS)
        moving = speed[speed > 0.3]
        med = np.percentile(moving, pct) if locomotion and len(moving) else 0
        if locomotion: print(name, 'speed percentiles (source m/s) 10/50/90:', *np.round(np.percentile(moving, [10, 50, 90]), 2), 'aiming', round(float(med), 2), flush=True)
        best = (1e18, 0, 0)
        for st in range(min(win, N // 4), max(min(win, N // 4) + 1, N - b_len - min(win, N // 4)), 2):
            seg = slice(st, st + b_len)
            steady = (np.std(speed[seg]) * 4 + np.mean(turn[seg]) * 0.6 + abs(np.mean(speed[seg]) - med) * 2) if locomotion else np.mean(turn[seg]) * 0.3
            for L in range(a_len, b_len + 1):
                e = st + L
                if e >= N: break
                d = np.sum((rel[e] - rel[st]) ** 2) + 4 * np.sum((vrel[e] - vrel[st]) ** 2) * FPS
                score = d * 10 + steady
                if score < best[0]: best = (score, st, e)
        _, st, en = best
        if locomotion: clip_speed = float(np.mean(speed[st:en]) * leg)
    L = en - st
    print(f"CUT {name}: frames {st}-{en} ({L / FPS:.2f} s) speed {clip_speed:.2f} m/s (target scale)", flush=True)

    # ---- 3. retarget: loops in place per frame; one-shots in one fixed frame taken at their start
    for a in [a for a in bpy.data.actions if a.name == name]: bpy.data.actions.remove(a)
    out = bpy.data.actions.new(name); out.use_fake_user = True
    T.animation_data.action = out
    hips0 = T_rest["Hips"].translation
    quats, locs = [], []
    for k in range(L + 1):
        i = st + k
        sc.frame_set(f0 + i)
        ref = st if oneshot else i
        RzM = yaw_q(-head[ref]).to_matrix().to_4x4()
        pi = i if in_place else ref
        p0 = Vector((path[pi, 0], path[pi, 1], 0))
        for pb in T.pose.bones: pb.matrix_basis = Matrix.Identity(4)
        vl.update()
        for t, s in MAP:
            Sw = RzM @ Matrix.Translation(-p0) @ pose_world(S, s)
            R = Sw.to_quaternion() @ S_rest[s].to_quaternion().inverted() @ CORR[t] @ T_rest[t].to_quaternion()
            if t == "Hips":
                rh = Sw.translation; rest_h = S_rest[s].translation
                pos = Vector((rh.x * leg, rh.y * leg, hips0.z + (rh.z - rest_h.z) * leg))
            else:
                pos = pose_world(T, P + t).translation
            T.pose.bones[P + t].matrix = T.matrix_world.inverted() @ (Matrix.Translation(pos) @ R.to_matrix().to_4x4())
            vl.update()
        quats.append({t: T.pose.bones[P + t].rotation_quaternion.copy() for t, _ in MAP})
        locs.append(T.pose.bones[P + "Hips"].location.copy())

    # ---- 4. key it; loops blend their last frames into the first
    B = max(4, L // 3)
    for k in range(L + 1):
        w = max(0.0, (k - (L - B)) / B) if blend_end else 0.0
        w = w * w * (3 - 2 * w)
        for t, _ in MAP:
            q = quats[k][t]; q0 = quats[0][t]
            if q.dot(q0) < 0: q0 = -q0
            pb = T.pose.bones[P + t]
            pb.rotation_quaternion = q.slerp(q0, w)
            pb.keyframe_insert("rotation_quaternion", frame=k, group=pb.name)
        hb = T.pose.bones[P + "Hips"]
        hb.location = locs[k].lerp(locs[0], w)
        hb.keyframe_insert("location", frame=k, group=hb.name)
    print(f"CLIP {name} {L + 1} keys ({'one-shot' if oneshot else 'loop'}), speed {clip_speed:.2f}", flush=True)
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions):
        if a.users == 0 and not a.use_fake_user: bpy.data.actions.remove(a)

for a in bpy.data.actions: a.use_fake_user = True
T.animation_data.action = None
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
                          export_force_sampling=True, export_def_bones=False)
print("DONE", OUT, sorted(a.name for a in bpy.data.actions))
