# Blender headless: export a Quaternius character .blend to GLB (mesh + rig, no animations).
# usage: blender -b file.blend -P blend_to_glb.py -- out.glb
import bpy, sys
out = sys.argv[sys.argv.index("--") + 1]
for o in list(bpy.context.scene.objects):
    if o.type not in ('MESH', 'ARMATURE'):
        bpy.data.objects.remove(o, do_unlink=True)
mats = {}
for m in bpy.data.materials:
    c = None
    if m.use_nodes:
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b: c = tuple(round(v, 3) for v in b.inputs['Base Color'].default_value[:3])
    mats[m.name] = c or tuple(round(v, 3) for v in m.diffuse_color[:3])
print("MATS", mats, flush=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_apply=False)
print("OK", out, flush=True)
