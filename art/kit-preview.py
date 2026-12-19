"""Render the reusable Blender assets independently of the game camera."""

import bpy, math
from mathutils import Vector, Euler
from pathlib import Path

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 6
scene.cycles.use_denoising = True
scene.render.resolution_x = 1920
scene.render.resolution_y = 1140
scene.render.resolution_percentage = 100
scene.render.filepath = str(
    Path(__file__).resolve().parent.parent / "proof/royale/streetkit.png"
)
scene.world = bpy.data.worlds.new("Twilight")
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (
    0.014,
    0.007,
    0.047,
    1,
)
scene.view_settings.view_transform = "AgX"
cam = bpy.data.cameras.new("Shelf")
scene.camera = bpy.data.objects.new("Shelf", cam)
scene.collection.objects.link(scene.camera)
cam.type = "ORTHO"
cam.ortho_scale = 24
scene.camera.location = (0, 0, 28)


def light(x, y, z, col, power):
    a = bpy.data.lights.new("Silk", "AREA")
    a.energy = power * 0.57
    a.color = col
    a.shape = "DISK"
    a.size = 14
    o = bpy.data.objects.new("Silk", a)
    scene.collection.objects.link(o)
    o.location = (x, y, z)
    o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()


light(-9, 8, 10, (0.46, 0.86, 1), 5800)
light(8, 4, 6, (1, 0.24, 0.47), 3900)
light(1, -8, 10, (0.68, 0.52, 1), 3500)


def label(txt, x, y, size, col):
    font = bpy.data.curves.new("Caption", "FONT")
    font.body = txt
    font.size = size
    font.align_x = "CENTER"
    obj = bpy.data.objects.new("Caption", font)
    scene.collection.objects.link(obj)
    obj.location = (x, y, 3)
    font.materials.append(bpy.data.materials.new("Ink"))
    mat = font.materials[0]
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Emission Color"].default_value = (*col, 1)
    bs.inputs["Emission Strength"].default_value = 2
    bs.inputs["Base Color"].default_value = (0, 0, 0, 1)


label(
    "B A T T L E V E R S E     /     S T R E E T   K I T",
    0,
    6.23,
    0.49,
    (0.27, 0.77, 1),
)
for o in scene.objects:
    if o.type == "MESH":
        o.hide_render = True
for i, name in enumerate(
    [
        "ramen",
        "vending",
        "arcade",
        "sign",
        "deck",
        "rail",
        "truss",
        "conduit",
        "vent",
        "louver",
        "freight",
        "barrel",
    ]
):
    x = (i % 4 - 1.5) * 5.8
    y = 4.36 - (i // 4) * 4.23
    label(name.upper(), x, y - 1.9, 0.27, (0.68, 0.8, 1))
    for asset in [name, "arcadeRose"] if name == "arcade" else [name]:
        o = bpy.data.objects[asset]
        o.hide_render = False
        o.rotation_euler = (
            Euler((math.radians(-61), 0, 0))
            .to_matrix()
            .__matmul__(Euler((0, 0, math.radians(-29))).to_matrix())
            .to_euler()
        )
        corners = [o.rotation_euler.to_matrix() @ Vector(v) for v in o.bound_box]
        lo = Vector(map(min, zip(*corners)))
        hi = Vector(map(max, zip(*corners)))
        size = min(4.86 / (hi.x - lo.x), 2.93 / (hi.y - lo.y))
        o.scale = (size,) * 3
        dx = 1.04 if asset == "arcadeRose" else -1.04 if asset == "arcade" else 0
        o.location = Vector((x + dx, y, 0)) - (hi + lo) * size / 2
bpy.ops.render.render(write_still=True)
