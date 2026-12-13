# Blender headless: convert Quaternius FBX characters to GLB (with all animations).
# usage: blender -b -P fbx_to_glb.py -- out_dir in1.fbx in2.fbx ...
import bpy, sys, os
argv = sys.argv[sys.argv.index("--") + 1:]
out_dir, files = argv[0], argv[1:]
for f in files:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f, automatic_bone_orientation=True)
    acts = [a.name for a in bpy.data.actions]
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
    mats = sorted({m.name for o in meshes for m in o.data.materials if m})
    name = os.path.splitext(os.path.basename(f))[0]
    out = os.path.join(out_dir, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True,
                              export_animation_mode='ACTIONS', export_apply=False)
    print(f"OK {name} tris={tris} mats={mats} anims={len(acts)} {acts}")
