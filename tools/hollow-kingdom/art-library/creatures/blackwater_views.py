"""Photograph an exported Blackwater game mesh. Pass a GLB and output prefix after --."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import aim, softbox

arguments = sys.argv[sys.argv.index("--") + 1:]
path, prefix = (Path(a).resolve() for a in arguments[:2])
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.fps = 30
bpy.ops.import_scene.gltf(filepath=str(path))
arm = next(o for o in s.objects if o.type == "ARMATURE")
for track in arm.animation_data.nla_tracks:
    track.mute = True
arm.animation_data.action = bpy.data.actions["Idle"]
s.frame_set(1)

bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.012))
floor = bpy.context.object
mat = bpy.data.materials.new("Mid-grey ground")
mat.diffuse_color = (.15, .16, .17, 1)
floor.data.materials.append(mat)
s.world = bpy.data.worlds.new("Neutral diffuse bounce")
s.world.use_nodes = True
s.world.node_tree.nodes["Background"].inputs[0].default_value = (.47, .49, .53, 1)
s.world.node_tree.nodes["Background"].inputs[1].default_value = .72
softbox("Large daylight key", (2.4, -3.4, 5), (1, .96, .91), 475, 3.5)
softbox("Overcast rim", (-3.2, 2.1, 4.1), (.86, .93, 1), 620, 3)
softbox("Front fill", (-2.3, -3.2, 1.9), (.90, .95, 1), 110, 2.4)
bpy.ops.object.camera_add()
camera = bpy.context.object
s.camera = camera
s.render.engine = "CYCLES"
s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces = 5, True, 3
s.render.threads_mode, s.render.threads = "FIXED", 2
s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 800, 520, 100
s.render.image_settings.file_format, s.render.image_settings.quality = "JPEG", 93
views = [
    ("front", "Idle", 1, (0, -6, 1.28), (0, -.1, 1.12), 3.8),
    ("side", "Idle", 1, (5.5, .34, 1.26), (0, .34, 1.10), 5.15),
    ("three-quarter", "Idle", 1, (4.6, -3.5, 2.14), (0, .22, 1.12), 4.64),
    ("bite", "BiteWindup", 22, (2.8, -3.5, 2.18), (0, -.92, 1.61), 2.0),
]
if "--sweep" in arguments[2:]:
    views = [("sweep", "Sweep", 8, (3.5, -4.0, 3.8), (0, .1, .90), 5.1)]
if "--thumbnail" in arguments[2:]:
    views = [("thumbnail", "Idle", 1, (4.6, -3.5, 2.14), (0, .22, 1.12), 4.54)]
    s.render.resolution_x, s.render.resolution_y = 256, 192
for name, clip, frame, position, target, size in views:
    arm.animation_data.action = bpy.data.actions[clip]
    s.frame_set(frame)
    camera.location = position
    camera.data.type, camera.data.ortho_scale = "ORTHO", size
    aim(camera, target)
    target_path = prefix if name == "thumbnail" else prefix.parent / (prefix.name + "-" + name + ".jpg")
    s.render.filepath = str(target_path)
    bpy.ops.render.render(write_still=True)
