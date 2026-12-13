# Blender headless: retarget Quaternius "Universal Animation Library" clips onto the
# Quaternius "Ultimate Animated Character Pack" rig, and author Wave / Handshake clips.
# Output: a GLB holding the target armature (no mesh) and one action per clip.
#
# usage: blender -b -P retarget.py -- target_char.glb ual.glb out_anims.glb
import bpy, sys
from mathutils import Matrix, Vector, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
TARGET, SOURCE, OUT = argv[0], argv[1], argv[2]

# source clip name -> output clip name
CLIPS = {
    "Idle_Loop": "Idle", "Idle_Talking_Loop": "Talk", "Walk_Loop": "Walk",
    "Walk_Formal_Loop": "WalkFormal", "Jog_Fwd_Loop": "Jog", "Sprint_Loop": "Sprint",
    "Jump_Start": "JumpStart", "Jump_Loop": "JumpAir", "Jump_Land": "JumpLand",
    "Interact": "Interact", "Sitting_Idle_Loop": "SitIdle",
    "Sitting_Talking_Loop": "SitTalk", "Dance_Loop": "Dance", "PickUp_Table": "PickUp",
}
# target bone <- source bone (order matters: parents first)
MAP = [
    ("Body", "DEF-hips"), ("Abdomen", "DEF-spine.001"), ("Torso", "DEF-spine.003"),
    ("Neck", "DEF-neck"), ("Head", "DEF-head"),
    ("Shoulder.L", "DEF-shoulder.L"), ("UpperArm.L", "DEF-upper_arm.L"),
    ("LowerArm.L", "DEF-forearm.L"), ("Fist.L", "DEF-hand.L"),
    ("Shoulder.R", "DEF-shoulder.R"), ("UpperArm.R", "DEF-upper_arm.R"),
    ("LowerArm.R", "DEF-forearm.R"), ("Fist.R", "DEF-hand.R"),
    ("UpperLeg.L", "DEF-thigh.L"), ("LowerLeg.L", "DEF-shin.L"),
    ("UpperLeg.R", "DEF-thigh.R"), ("LowerLeg.R", "DEF-shin.R"),
    ("Foot.L", "DEF-foot.L"), ("Foot.R", "DEF-foot.R"),
]
FEET = {"Foot.L": "LowerLeg.L", "Foot.R": "LowerLeg.R"}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=TARGET)
T = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
T.name = "TargetRig"
bpy.ops.import_scene.gltf(filepath=SOURCE)
S = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and o != T)
src_actions = {a.name: a for a in bpy.data.actions if a.name.endswith("_Rig") or "|" in a.name}
old_target_actions = [a for a in bpy.data.actions if a.name.startswith("CharacterArmature")]

def find_src(name):
    for k, a in src_actions.items():
        if k.split("|")[-1] in (name + "_Rig", name):
            return a
    return None

scene = bpy.context.scene
vl = bpy.context.view_layer
for pb in T.pose.bones:
    pb.rotation_mode = 'QUATERNION'

def rest_world(arm, name):
    return arm.matrix_world @ arm.data.bones[name].matrix_local

S_rest = {s: rest_world(S, s) for _, s in MAP}
T_rest = {t: rest_world(T, t) for t, _ in MAP}
leg_scale = (T_rest["UpperLeg.L"].translation.z - T_rest["Foot.L"].translation.z) / \
            (S_rest["DEF-thigh.L"].translation.z - S_rest["DEF-foot.L"].translation.z)
# keep the body height: hips start at the target's rest hip position
print("leg_scale", leg_scale, flush=True)

def set_world(pb, M):
    pb.matrix = T.matrix_world.inverted() @ M
    vl.update()

def pose_world(arm, name):
    return arm.matrix_world @ arm.pose.bones[name].matrix

def apply_frame():
    for t, s in MAP:
        Sw = pose_world(S, s)
        R = (Sw.to_quaternion() @ S_rest[s].to_quaternion().inverted() @ T_rest[t].to_quaternion())
        pb = T.pose.bones[t]
        if t == "Body":
            delta = Sw.translation - S_rest[s].translation
            pos = T_rest[t].translation + delta * leg_scale
        elif t in FEET:
            pos = T.matrix_world @ T.pose.bones[FEET[t]].tail
        else:
            pos = pose_world(T, t).translation
        set_world(pb, Matrix.Translation(pos) @ R.to_matrix().to_4x4())

def key_frame(f):
    for t, _ in MAP:
        pb = T.pose.bones[t]
        pb.keyframe_insert("rotation_quaternion", frame=f, group=t)
        if t == "Body" or t in FEET:
            pb.keyframe_insert("location", frame=f, group=t)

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
        scene.frame_set(f)
        reset_target()
        apply_frame()
        key_frame(f - f0)
    made.append(act)
    print("CLIP", out_name, f1 - f0 + 1, "frames", flush=True)

# ---- authored clips, layered on the Idle pose ----
import math
def aim(bone, direction):
    """Rotate bone (world) so it points along direction, keeping its position."""
    pb = T.pose.bones[bone]
    M = pose_world(T, bone)
    head = M.translation
    tail = T.matrix_world @ pb.tail
    q = (tail - head).normalized().rotation_difference(Vector(direction).normalized())
    set_world(pb, Matrix.Translation(head) @ (q @ M.to_quaternion()).to_matrix().to_4x4())

idle = find_src("Idle_Loop")
def authored(name, frames, fn):
    S.animation_data.action = idle
    act = bpy.data.actions.new(name)
    T.animation_data.action = act
    f0 = int(idle.frame_range[0])
    for i in range(frames):
        scene.frame_set(f0 + (i % int(idle.frame_range[1] - f0)))
        reset_target(); apply_frame()
        fn(i / (frames - 1))
        for b in ("UpperArm.R", "LowerArm.R", "Fist.R"):
            T.pose.bones[b].keyframe_insert("rotation_quaternion", frame=i, group=b)
        key_frame(i)
    made.append(act)
    print("CLIP", name, frames, "frames (authored)", flush=True)

# character faces -Y; its right arm is on -X
def wave(u):
    lift = min(1.0, u * 5) if u < 0.8 else max(0.0, (1 - u) * 5)
    up = Vector((-0.55, -0.25, 0.65)); down = Vector((-0.15, 0.0, -1.0))
    aim("UpperArm.R", down.lerp(up, lift))
    sw = math.sin(u * math.pi * 8)
    fore = Vector((-0.25 + 0.38 * sw, -0.2, 1.0))
    aim("LowerArm.R", down.lerp(fore, lift))
    aim("Fist.R", down.lerp(fore, lift))

def handshake(u):
    reach = min(1.0, u * 4) if u < 0.85 else max(0.0, (1 - u) * 6.6)
    down = Vector((-0.15, 0.0, -1.0))
    aim("UpperArm.R", down.lerp(Vector((-0.12, -0.8, -0.6)), reach))
    bob = 0.12 * math.sin(u * math.pi * 6) * (1 if 0.25 < u < 0.85 else 0)
    aim("LowerArm.R", down.lerp(Vector((0.05, -1.0, bob)), reach))
    aim("Fist.R", down.lerp(Vector((0.05, -1.0, bob)), reach))

authored("Wave", 72, wave)
authored("Handshake", 90, handshake)

# ---- clean up and export the rig + clips only ----
for a in list(bpy.data.actions):
    if a not in made:
        bpy.data.actions.remove(a)
for o in list(bpy.context.scene.objects):
    if o != T:
        bpy.data.objects.remove(o, do_unlink=True)
for a in made:
    a.use_fake_user = True
T.animation_data.action = None
reset_target()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True,
                          export_animation_mode='ACTIONS', export_force_sampling=True,
                          export_def_bones=False)
print("DONE", OUT, [a.name for a in made], flush=True)
