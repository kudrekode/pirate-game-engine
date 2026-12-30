"""Photograph an explicitly supplied game GLB. The same cameras are used for every revision."""
import argparse
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import add_rider, aim, softbox


def photograph(path, output, views, quick):
    scene = bpy.context.scene
    scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=str(path))
    rig = next(obj for obj in scene.objects if obj.type == "ARMATURE")
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, .014))
    floor = bpy.context.object
    clay = bpy.data.materials.new("Mid-grey sweep")
    clay.diffuse_color = (.18, .19, .20, 1)
    floor.data.materials.append(clay)
    scene.world = bpy.data.worlds.new("Soft daylight")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.48, .49, .51, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .32
    softbox("Window", (3, -4, 5), (1, .95, .89), 630, 3.0)
    softbox("Bounce", (-3, -2, 2.7), (.87, .91, 1), 110, 3)
    softbox("Rear", (-1, 3, 4), (1, .94, .87), 360, 2.6)
    bpy.ops.object.camera_add()
    scene.camera = camera = bpy.context.object
    camera.data.type = "ORTHO"
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 3 if quick else 14
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.render.resolution_x, scene.render.resolution_y = 900, 750
    scene.render.resolution_percentage = 65 if quick else 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 94
    scene.view_settings.view_transform = "AgX"
    for label, eye, target, width in [
        ("side", (5, -.14, 1.63), (0, -.14, 1.11), 3.27),
        ("front", (0, -6, 1.69), (0, 0, 1.11), 3.27),
        ("three-quarter", (3.75, -2.8, 1.74), (0, -.15, 1.08), 3.24),
        ("head", (2.6, -2.35, 2.03), (0, -.94, 1.77), 1.20),
        ("mounted", (3.75, -2.2, 1.8), (0, -.12, 1.36), 3.90),
    ]:
        if views and label not in views:
            continue
        rig.animation_data.action = bpy.data.actions["HorseWalk" if label == "mounted" else "HorseIdle"]
        scene.frame_set(9 if label == "mounted" else 0)
        if label == "mounted":
            add_rider(rig)
        camera.location = eye
        aim(camera, target)
        camera.data.ortho_scale = width
        scene.render.filepath = str(output.parent / (output.name + "-" + label + ".jpg"))
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("glb", type=Path)
    parser.add_argument("output_prefix", type=Path)
    parser.add_argument("--views", nargs="+")
    parser.add_argument("--quick", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    photograph(args.glb.resolve(), args.output_prefix.resolve(), args.views, args.quick)
