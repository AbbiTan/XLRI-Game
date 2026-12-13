# Blender headless: turn an AI-generated, auto-rigged character (Tripo "mixamo" spec rig)
# into a game-ready GLB: face -Y, real-world height, decimated mesh, 1K textures, and the
# free Quaternius Universal Animation Library clips retargeted onto its skeleton (plus
# authored Wave / Handshake). No paid animation services involved.
#
# usage: blender -b -P retarget_mixamo.py -- rigged.glb ual.glb out.glb [height_m] [tris] [shoe_h_m]
# shoe_h_m > 0 paints everything below that height dark (image-to-3D often turns dark shoes
# into skin-coloured feet).
import bpy, sys, math
import numpy as np
from mathutils import Matrix, Vector, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
TARGET, SOURCE, OUT = argv[0], argv[1], argv[2]
HEIGHT = float(argv[3]) if len(argv) > 3 else 1.62
TRIS = int(argv[4]) if len(argv) > 4 else 36000
SHOE_H = float(argv[5]) if len(argv) > 5 else 0.0
TEX = 1024

CLIPS = {
    "Idle_Loop": "Idle", "Idle_Talking_Loop": "Talk", "Walk_Loop": "Walk",
    "Walk_Formal_Loop": "WalkFormal", "Jog_Fwd_Loop": "Jog", "Sprint_Loop": "Sprint",
    "Jump_Start": "JumpStart", "Jump_Loop": "JumpAir", "Jump_Land": "JumpLand",
    "Interact": "Interact", "Sitting_Idle_Loop": "SitIdle", "Sitting_Talking_Loop": "SitTalk",
    "Sitting_Enter": "SitDown", "Sitting_Exit": "StandUp", "Dance_Loop": "Dance",
    "PickUp_Table": "PickUp", "Driving_Loop": "Drive", "Push_Loop": "Push",
}
P = "mixamorig:"
# target <- source, parents first. ALIGN: limb bones whose rest direction differs between
# an A-pose target and the T-pose source; their rest direction is matched before transfer.
MAP = [
    ("Hips", "DEF-hips"), ("Spine", "DEF-spine.001"), ("Spine1", "DEF-spine.002"),
    ("Spine2", "DEF-spine.003"), ("Neck", "DEF-neck"), ("Head", "DEF-head"),
    ("LeftShoulder", "DEF-shoulder.L"), ("LeftArm", "DEF-upper_arm.L"),
    ("LeftForeArm", "DEF-forearm.L"), ("LeftHand", "DEF-hand.L"),
    ("RightShoulder", "DEF-shoulder.R"), ("RightArm", "DEF-upper_arm.R"),
    ("RightForeArm", "DEF-forearm.R"), ("RightHand", "DEF-hand.R"),
    ("LeftUpLeg", "DEF-thigh.L"), ("LeftLeg", "DEF-shin.L"), ("LeftFoot", "DEF-foot.L"),
    ("LeftToeBase", "DEF-toe.L"),
    ("RightUpLeg", "DEF-thigh.R"), ("RightLeg", "DEF-shin.R"), ("RightFoot", "DEF-foot.R"),
    ("RightToeBase", "DEF-toe.R"),
]
ALIGN = {"LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand", "RightShoulder", "RightArm",
         "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "RightUpLeg", "RightLeg"}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
vl = bpy.context.view_layer

# ---------------- target: orient, scale, decimate, shrink textures ----------------
bpy.ops.import_scene.gltf(filepath=TARGET)
T = next(o for o in scene.objects if o.type == 'ARMATURE')
T.name = "HeroRig"
meshes = [o for o in scene.objects if o.type == 'MESH' and o.parent == T]
for o in list(scene.objects):          # stray import helpers
    if o.type == 'MESH' and o.parent is None:
        bpy.data.objects.remove(o, do_unlink=True)

# which way does it face? feet point forward
foot = T.data.bones[P + "LeftFoot"]
fwd = (T.matrix_world.to_3x3() @ (foot.tail_local - foot.head_local)); fwd.z = 0; fwd.normalize()
yaw = math.atan2(fwd.x, -fwd.y)        # angle that maps fwd onto -Y
mn_z = min((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box)
mx_z = max((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box)
s = HEIGHT / (mx_z - mn_z)
print("facing", tuple(round(v, 2) for v in fwd), "yaw", math.degrees(yaw), "scale", s, flush=True)
T.matrix_world = (Matrix.Rotation(-yaw, 4, 'Z') @ Matrix.Scale(s, 4) @ Matrix.Translation((0, 0, -mn_z))) @ T.matrix_world
vl.update()
bpy.ops.object.select_all(action='DESELECT')
T.select_set(True)
for o in meshes: o.select_set(True)
vl.objects.active = T
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

for o in meshes:
    n = len(o.data.polygons)
    if n > TRIS:
        m = o.modifiers.new("dec", 'DECIMATE'); m.ratio = TRIS / n; m.use_collapse_triangulate = True
        vl.objects.active = o
        # keep the armature modifier last so the decimated mesh stays skinned
        bpy.ops.object.modifier_move_to_index(modifier="dec", index=0)
        bpy.ops.object.modifier_apply(modifier="dec")
    print("mesh", o.name, n, "->", len(o.data.polygons), flush=True)
    for mat in o.data.materials:
        if not mat or not mat.use_nodes: continue
        for nd in mat.node_tree.nodes:
            if nd.type == 'TEX_IMAGE' and nd.image and max(nd.image.size) > TEX:
                nd.image.scale(TEX, TEX)
        b = mat.node_tree.nodes.get("Principled BSDF")
        if b: b.inputs["Roughness"].default_value = 0.8

def paint_shoes(o, h):
    # base colour image of the mesh's first material
    mat = o.data.materials[0]; bsdf = mat.node_tree.nodes.get("Principled BSDF")
    link = bsdf.inputs["Base Color"].links[0] if bsdf and bsdf.inputs["Base Color"].links else None
    img = link.from_node.image if link and link.from_node.type == 'TEX_IMAGE' else None
    if img is None: print("no base colour image on", o.name); return
    W, H = img.size
    px = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
    me = o.data; uvl = me.uv_layers.active.data; vz = [v.co.z for v in me.vertices]
    me.calc_loop_triangles(); n = 0
    for tri in me.loop_triangles:
        zs = [vz[i] for i in tri.vertices]
        if min(zs) > h: continue
        uv = np.array([uvl[l].uv[:] for l in tri.loops]) * [W, H]
        x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
        x0, y0 = max(x0 - 1, 0), max(y0 - 1, 0); x1, y1 = min(x1 + 1, W - 1), min(y1 + 1, H - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = uv
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9: continue
        l0 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / d
        l1 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / d
        l2 = 1 - l0 - l1
        inside = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
        z = l0 * zs[0] + l1 * zs[1] + l2 * zs[2]
        w = np.clip((h - z) / 0.012, 0, 1) * inside        # soft 1.2 cm edge at the shoe line
        blk = px[y0:y1 + 1, x0:x1 + 1, :3]
        shoe = 0.012 + blk * 0.10                           # near-black, keeps a hint of the shading
        px[y0:y1 + 1, x0:x1 + 1, :3] = blk * (1 - w[..., None]) + shoe * w[..., None]
        n += 1
    img.pixels.foreach_set(px.ravel()); img.update()
    print("shoes painted on", n, "triangles below", h, "m", flush=True)

if SHOE_H > 0:
    for o in meshes: paint_shoes(o, SHOE_H)

# ---------------- source ----------------
bpy.ops.import_scene.gltf(filepath=SOURCE)
S = next(o for o in scene.objects if o.type == 'ARMATURE' and o != T)
src_actions = {a.name: a for a in bpy.data.actions}
def find_src(name):
    return src_actions.get(name + "_Rig") or src_actions.get(name)

for pb in T.pose.bones:
    pb.rotation_mode = 'QUATERNION'

def rest_world(arm, name):
    return arm.matrix_world @ arm.data.bones[name].matrix_local
def rest_dir(arm, name):
    b = arm.data.bones[name]
    return (arm.matrix_world.to_3x3() @ (b.tail_local - b.head_local)).normalized()

# source rest = its T-pose action frame if present, else the bind pose
S_rest = {s: rest_world(S, s) for _, s in MAP}
T_rest = {P + t: rest_world(T, P + t) for t, _ in MAP}
CORR = {}
for t, s_ in MAP:
    if t in ALIGN:
        CORR[P + t] = rest_dir(T, P + t).rotation_difference(rest_dir(S, s_))
    else:
        CORR[P + t] = Quaternion()
leg_scale = (T_rest[P + "LeftUpLeg"].translation.z - T_rest[P + "LeftFoot"].translation.z) / \
            (S_rest["DEF-thigh.L"].translation.z - S_rest["DEF-foot.L"].translation.z)
print("leg_scale", leg_scale, flush=True)

def set_world(pb, M):
    pb.matrix = T.matrix_world.inverted() @ M
    vl.update()
def pose_world(arm, name):
    return arm.matrix_world @ arm.pose.bones[name].matrix

def apply_frame():
    for t, s_ in MAP:
        t = P + t
        Sw = pose_world(S, s_)
        R = Sw.to_quaternion() @ S_rest[s_].to_quaternion().inverted() @ CORR[t] @ T_rest[t].to_quaternion()
        if t == P + "Hips":
            pos = T_rest[t].translation + (Sw.translation - S_rest[s_].translation) * leg_scale
        else:
            pos = pose_world(T, t).translation
        set_world(T.pose.bones[t], Matrix.Translation(pos) @ R.to_matrix().to_4x4())

def key_frame(f):
    for t, _ in MAP:
        pb = T.pose.bones[P + t]
        pb.keyframe_insert("rotation_quaternion", frame=f, group=pb.name)
        if t == "Hips":
            pb.keyframe_insert("location", frame=f, group=pb.name)

def reset_target():
    for pb in T.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    vl.update()

T.animation_data_create(); S.animation_data_create()
made = []
for src_name, out_name in CLIPS.items():
    a = find_src(src_name)
    if not a:
        print("MISSING", src_name, flush=True); continue
    S.animation_data.action = a
    act = bpy.data.actions.new(out_name)
    T.animation_data.action = act
    f0, f1 = int(a.frame_range[0]), int(a.frame_range[1])
    for f in range(f0, f1 + 1):
        scene.frame_set(f); reset_target(); apply_frame(); key_frame(f - f0)
    made.append(act)
    print("CLIP", out_name, f1 - f0 + 1, "frames", flush=True)

# ---------------- authored clips (layered on Idle) ----------------
def aim(bone, direction):
    pb = T.pose.bones[bone]
    M = pose_world(T, bone)
    head = M.translation
    tail = T.matrix_world @ pb.tail
    q = (tail - head).normalized().rotation_difference(Vector(direction).normalized())
    set_world(pb, Matrix.Translation(head) @ (q @ M.to_quaternion()).to_matrix().to_4x4())

idle = find_src("Idle_Loop")
RA, RF, RH = P + "RightArm", P + "RightForeArm", P + "RightHand"
def authored(name, frames, fn):
    S.animation_data.action = idle
    act = bpy.data.actions.new(name)
    T.animation_data.action = act
    f0 = int(idle.frame_range[0]); span = int(idle.frame_range[1] - f0)
    for i in range(frames):
        scene.frame_set(f0 + (i % span)); reset_target(); apply_frame()
        fn(i / (frames - 1))
        key_frame(i)
    made.append(act)
    print("CLIP", name, frames, "frames (authored)", flush=True)

# character faces -Y; its right arm is on -X
def wave(u):
    lift = min(1.0, u * 5) if u < 0.8 else max(0.0, (1 - u) * 5)
    up = Vector((-0.55, -0.25, 0.65)); down = Vector((-0.15, 0.0, -1.0))
    aim(RA, down.lerp(up, lift))
    sw = math.sin(u * math.pi * 8)
    fore = Vector((-0.25 + 0.38 * sw, -0.2, 1.0))
    aim(RF, down.lerp(fore, lift)); aim(RH, down.lerp(fore, lift))

def handshake(u):
    reach = min(1.0, u * 4) if u < 0.85 else max(0.0, (1 - u) * 6.6)
    down = Vector((-0.15, 0.0, -1.0))
    aim(RA, down.lerp(Vector((-0.12, -0.8, -0.6)), reach))
    bob = 0.12 * math.sin(u * math.pi * 6) * (1 if 0.25 < u < 0.85 else 0)
    aim(RF, down.lerp(Vector((0.05, -1.0, bob)), reach)); aim(RH, down.lerp(Vector((0.05, -1.0, bob)), reach))

authored("Wave", 72, wave)
authored("Handshake", 90, handshake)

# ---------------- export rig + skinned mesh + clips ----------------
for a in list(bpy.data.actions):
    if a not in made: bpy.data.actions.remove(a)
for o in list(scene.objects):
    if o != T and o not in meshes: bpy.data.objects.remove(o, do_unlink=True)
for a in made: a.use_fake_user = True
T.animation_data.action = None
reset_target()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True,
                          export_animation_mode='ACTIONS', export_force_sampling=True,
                          export_image_format='JPEG', export_jpeg_quality=85,
                          export_def_bones=False)
print("DONE", OUT, [a.name for a in made], flush=True)
