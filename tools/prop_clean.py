# blender -b -P prop.py -- in.glb out.glb height yawDeg faces texSize preview.png
import bpy, sys, math, mathutils
a = sys.argv[sys.argv.index('--') + 1:]
src, dst, H, yaw, faces, tex, prev = a[0], a[1], float(a[2]), float(a[3]), int(a[4]), int(a[5]), a[6]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
n = len(ob.data.polygons)
if n > faces:
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = faces / n
    bpy.ops.object.modifier_apply(modifier='d')
bb = [ob.matrix_world @ mathutils.Vector(c) for c in ob.bound_box]
mn = mathutils.Vector([min(v[i] for v in bb) for i in range(3)]); mx = mathutils.Vector([max(v[i] for v in bb) for i in range(3)])
s = H / (mx.z - mn.z)
ob.data.transform(mathutils.Matrix.Translation((-(mn.x + mx.x) / 2, -(mn.y + mx.y) / 2, -mn.z)))
ob.data.transform(mathutils.Matrix.Rotation(math.radians(yaw), 4, 'Z') @ mathutils.Matrix.Scale(s, 4))
for img in bpy.data.images:
    if img.size[0] > tex: img.scale(tex, tex)
for o in list(bpy.context.scene.objects):
    if o != ob: bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85, use_selection=False)
print('FACES', len(ob.data.polygons), 'DIMS', [round(d, 2) for d in ob.dimensions])
# preview: front (-Y in Blender = +Z glTF) and a side
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.render.resolution_x = 400; sc.render.resolution_y = 400
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.6
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
d = H * 2.6
import os
for k, ang in enumerate([0, 90]):
    t = math.radians(ang); cam.location = (d * math.sin(t), -d * math.cos(t), H * 0.8)
    cam.rotation_euler = (mathutils.Vector((0, 0, H / 2)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = prev.replace('.png', f'_{k}.png'); bpy.ops.render.render(write_still=True)
