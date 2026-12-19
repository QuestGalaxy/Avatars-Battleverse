"""blender -b -t 4 -P art/streetkit.py (from project root).
Each asset has a ground-centred origin, faces -Y, and is independently appendable.
Export a packed, batched-friendly mesh library for the PlayCanvas client.
"""

import bpy, bmesh
from mathutils import Matrix, Vector

from pathlib import Path
from math import pi

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parent
D = 0x100E27
M = 0x383759
S = 0x757B98
A = 0xB8C6DB
K = 0x070818
C = 0x45FAFF
P = 0xFF259B
G = 0xFFB131
R = 0xFF472D
L = 0xB7FF3C
W = 0xFFF4DF
lights = [C, P, G, R, L, W]
palette = [D, M, S, A, K] + lights + [0x714223, 0xB96A32, 0xE09246, 0x952347, 0x233966]
palette.extend([0x207759, 0x72AB3C, 0x837966, 0xE7FBFF, 0x74BCDB])
for col in palette:
    mat = bpy.data.materials.new("%06x" % col)
    mat.diffuse_color = [((col >> s & 255) / 255) ** 2.2 for s in (16, 8, 0)] + [1]
    bs = mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = mat.diffuse_color
    bs.inputs["Metallic"].default_value = 0.35
    bs.inputs["Roughness"].default_value = 0.36
    if col in lights:
        bs.inputs["Emission Color"].default_value = mat.diffuse_color
        bs.inputs["Emission Strength"].default_value = 3

bm = bmesh.new()


def part(x, h, z, w, t, d, col, bevel=0, axis=None, roll=0):
    # Artist-facing coordinates are game X, height, depth.
    rot = Matrix.Rotation(roll, 4, "Y")
    if axis:
        rot = Matrix.Rotation(
            pi / 2 if axis != "y" else 0, 4, "X" if axis == "z" else "Y"
        )
    mat = Matrix.Translation((x, -z, h)) @ rot @ Matrix.Diagonal((w, d, t, 1))
    if axis:
        vs = bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            segments=12,
            radius1=0.5,
            radius2=0.5,
            depth=1,
            matrix=mat,
        )["verts"]
    else:
        vs = bmesh.ops.create_cube(bm, size=1, matrix=mat)["verts"]
    edges = {e for v in vs for e in v.link_edges}
    faces = {f for v in vs for f in v.link_faces}
    for f in faces:
        f.material_index = palette.index(col)
    if bevel:
        bmesh.ops.bevel(
            bm,
            geom=list(edges),
            offset=min(bevel, min(w, t, d) * 0.38),
            segments=1,
            affect="EDGES",
            material=palette.index(col),
        )


def pipe(x, h, z, r, length, c, axis="y"):
    part(x, h, z, r * 2, length, r * 2, c, axis=axis)


def bar(x, h, z, length, t, c, angle=0):
    part(x, h, z, length, t, t, c, roll=angle)


def save(name):
    global bm
    bm.normal_update()
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    for col in palette:
        mesh.materials.append(bpy.data.materials["%06x" % col])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = (
        (len(bpy.context.scene.objects) - 1) % 4 * 10,
        (len(bpy.context.scene.objects) - 1) // 4 * 8,
        0,
    )
    obj.asset_mark()
    bm.free()
    bm = bmesh.new()


for i, c in enumerate([C, P]):
    part(0, 0.9, 0, 1.25, 1.8, 1.05, M, 0.11)
    part(0, 1.91, -0.17, 1.25, 1.12, 0.74, D, 0.085)
    part(0, 1.87, 0.225, 1.05, 0.9, 0.08, S, 0.03)
    part(0, 1.87, 0.275, 0.91, 0.76, 0.04, K)
    for j in range(4):
        bar(
            0,
            1.65 + j * 0.15,
            0.31,
            0.23 + (0.4 if j == 2 else 0.1),
            0.065,
            [c, G, W, c][j],
        )
    part(0, 2.58, -0.01, 1.32, 0.4, 1.17, D, 0.09)
    part(0, 2.59, 0.59, 1.08, 0.22, 0.05, c)
    part(0, 1.34, 0.37, 1.32, 0.16, 0.8, S, 0.06)
    pipe(-0.32, 1.54, 0.54, 0.04, 0.3, K)
    pipe(-0.32, 1.68, 0.54, 0.088, 0.15, R)
    for k in range(3):
        pipe(k * 0.17, 1.46, 0.58, 0.064, 0.075, [G, c, R][k])
    for s in (-1, 1):
        part(0.6 * s, 0.68, 0.54, 0.055, 1.13, 0.04, c)
    part(0, 0.7, 0.542, 0.41, 0.44, 0.06, D)
    bar(0, 0.74, 0.58, 0.23, 0.052, G)
    save(["arcade", "arcadeRose"][i])

part(0, 1.42, 0, 1.66, 2.84, 1.24, 0x952347, 0.12)
part(0, 1.83, 0.64, 1.48, 1.3, 0.09, K, 0.025)
for j in range(3):
    for k in range(6):
        pipe(
            (k - 2.5) * 0.226,
            1.46 + j * 0.4,
            0.72,
            0.078,
            0.255,
            [G, C, P, L, W, R][(k + j) % 6],
        )
    bar(0, 1.28 + j * 0.4, 0.73, 1.41, 0.04, S)
part(0, 0.53, 0.65, 1, 0.37, 0.1, D, 0.04)
bar(0, 2.65, 0.64, 1.28, 0.085, W)
bar(0.43, 0.97, 0.65, 0.53, 0.12, C)
save("vending")

part(0, 0.57, 0, 1.74, 1.14, 1.38, S, 0.1)
for axis, h, z in [("y", 1.14, 0), ("z", 0.57, 0.69)]:
    pipe(0, h, z, 0.53, 0.065, K, axis)
    for k in range(5):
        if axis == "y":
            part((k - 2) * 0.18, h + 0.05, z, 0.052, 0.04, 0.95 - abs(k - 2) * 0.14, M)
        else:
            bar(0, h + (k - 2) * 0.18, z + 0.05, 0.95 - abs(k - 2) * 0.14, 0.054, M)
    pipe(0, h + 0.06, z + 0.065, 0.14, 0.075, A, axis)
for s in [-1, 1]:
    part(0.72 * s, 0.55, 0.7, 0.09, 0.72, 0.04, D)
bar(0.62, 0.93, 0.72, 0.25, 0.052, C)
save("vent")

for s in (-1, 1):
    pipe(1.43 * s, 0.48, 0, 0.084, 0.96, S)
    pipe(1.43 * s, 0.09, 0, 0.158, 0.18, D)
    pipe(1.43 * s, 0.94, 0, 0.102, 0.13, G)
for h in [0.32, 0.79]:
    pipe(0, h, 0, 0.055, 2.89, M, "x")
pipe(0, 0.84, 0, 0.026, 2.85, G, "x")
save("rail")

for j in range(2):
    x = 0.18 * (-1 if j else 1)
    pipe(x, 1.41, 0, 0.142, 2.78, S if j else 0xB96A32)
    for h in [0.19, 1.22, 2.59]:
        pipe(x, h, 0, 0.18, 0.16, M)
        pipe(x, h + 0.068, 0, 0.183, 0.034, G if not j else C)
    pipe(x, 2.8, -0.28, 0.14, 0.76, S, "z")
save("conduit")

part(0, 1.45, 0, 1.68, 2.9, 0.49, D, 0.08)
for j in range(7):
    bar(0, 1.45 + (j - 3) * 0.34, 0.25, 1.46, 0.15, S)
    bar(0, 1.49 + (j - 3) * 0.34, 0.34, 1.38, 0.039, M)
for s in [-1, 1]:
    part(s * 0.82, 1.45, 0.23, 0.064, 2.82, 0.09, C)
save("louver")

part(0, 1.56, 0, 1.23, 3.12, 0.55, D, 0.11)
for s in (-1, 1):
    part(s * 0.53, 1.53, 0.29, 0.048, 2.84, 0.045, P)
for j in range(3):
    for s in (-1, 1):
        bar(s * 0.175, 0.65 + j * 0.84, 0.31, 0.46, 0.103, C if j else G, s * 0.74)
save("sign")

pipe(0, 0.51, 0, 0.47, 1.02, 0x952347)
for y in [0.08, 0.26, 0.8, 0.97]:
    pipe(0, y, 0, 0.49, 0.09, S if y < 0.9 else G)
pipe(0.22, 1.04, 0, 0.105, 0.07, K)
save("barrel")

for j in range(5):
    part((j - 2) * 0.238, 0.69, 0, 0.23, 1.18, 1.24, [0xB96A32, 0xE09246][j % 2], 0.02)
for s in [-1, 1]:
    for t in [-1, 1]:
        part(s * 0.615, 0.69, t * 0.61, 0.16, 1.38, 0.16, 0x714223, 0.035)
        part(s * 0.61, 0.69 + t * 0.61, 0, 0.15, 0.16, 1.36, S, 0.024)
        part(0, 0.69 + t * 0.61, s * 0.62, 1.39, 0.16, 0.15, 0x714223, 0.026)
        for k in [-1, 1]:
            pipe(t * 0.59, 0.69 + k * 0.59, s * 0.71, 0.048, 0.05, G, "z")
    bar(0, 0.69, 0.652, 1.46, 0.116, 0xE09246, s * pi / 4)
    part(s * 0.32, 1.35, 0, 0.074, 0.056, 1.3, S)
part(0, 0.69, 0.73, 0.45, 0.45, 0.1, D, 0.045, roll=pi / 4)
bar(0, 0.69, 0.8, 0.27, 0.1, G)
save("freight")

# Lanterns, illuminated counter and custom steaming bowl marquee.
part(0, 1.53, 0, 6.8, 3.06, 2.65, D, 0.19)
part(0, 1.67, 1.34, 5.9, 1.72, 0.14, 0x952347)
for j in range(19):
    part((j - 9) * 0.3, 1.76, 1.43, 0.21, 1.31, 0.08, G if j % 3 else R)
for s in [-1, 1]:
    part(3.06 * s, 1.54, 1.4, 0.22, 3.02, 0.24, 0xB96A32, 0.05)
    part(3.06 * s, 1.48, 1.54, 0.06, 2.6, 0.04, P)
part(0, 1, 1.8, 6.6, 0.18, 1.21, 0xB96A32, 0.06)
bar(0, 1, 2.41, 6.47, 0.067, G)
for k in range(-2, 3):
    pipe(k * 1.18, 0.33, 2.67, 0.08, 0.66, S)
    pipe(k * 1.18, 0.68, 2.67, 0.33, 0.17, 0x952347)
    pipe(k * 1.18, 1.17, 1.98, 0.2, 0.18, W)
    pipe(k * 1.18, 2.43, 2.04, 0.26, 0.64, R)
    for h in [2.11, 2.75]:
        pipe(k * 1.18, h, 2.04, 0.18, 0.1, D)
part(0, 3, 0, 7.54, 0.53, 4.16, M, 0.19)
bar(0, 2.93, 2.1, 7.25, 0.09, G)
for k in range(-13, 14):
    pipe(k * 0.265, 3.28, 0, 0.085, 3.84, S, "z")
part(0, 4, 1.4, 3.8, 2.31, 0.37, D, 0.14)
for j in range(4):
    bar(0, 3.41 + 0.16 * j, 1.62, 1.09 + j * 0.4, 0.082, G)
for j in [-1, 0, 1]:
    for t in range(3):
        bar(j * 0.42, 4.17 + t * 0.24, 1.62, 0.35, 0.082, R, 1.1 if t % 2 else 2.05)
bar(1.06, 4.51, 1.63, 1.74, 0.063, W, -0.79)
save("ramen")
# 6 x 6 metres, top flush with the ground plane. Stretch separately per axis.
part(0, -1.59, 0, 5.86, 2.82, 5.86, M, 0.21)
part(0, -0.25, 0, 6, 0.5, 6, D, 0.105)
part(0, -0.05, 0, 5.94, 0.1, 5.94, M, 0.036)
for s in [-1, 1]:
    for t in [-1, 1]:
        pipe(s * 2.78, -1.61, t * 2.78, 0.233, 2.74, S)
        for y in [-0.62, -2.76]:
            pipe(s * 2.78, y, t * 2.78, 0.26, 0.16, D)
    for y, width, c in [(-0.1, 0.085, C), (-0.31, 0.065, S), (-2.83, 0.19, D)]:
        part(s * 2.986, y, 0, 0.055, width, 5.87, c)
        part(0, y, s * 2.986, 5.87, width, 0.055, c)
    for i in [-2, -1, 0, 1, 2]:
        part(i, -1.62, s * 2.937, 0.902, 2.06, 0.07, D, 0.02)
        part(s * 2.937, -1.62, i, 0.07, 2.06, 0.902, D, 0.02)
        for j in range(3):
            y = -0.81 - j * 0.35
            col = [S, C, D, G][(i + j) % 4]
            part(i, y, s * 2.98, 0.62, 0.093, 0.04, col)
            part(s * 2.98, y, i, 0.04, 0.093, 0.62, col)
save("deck")
# Separate truss for bridges and elevated walkways.
for s in [-1, 1]:
    bar(0, 0.5 * s, 0, 5.95, 0.16, S)
    bar(0, 0.44 * s, 0.1, 5.95, 0.046, C)
for k in range(6):
    bar(k - 2.5, 0, 0, 1.33, 0.14, M, (-1) ** k * pi / 4)
save("truss")
exec((out / "worldkit.py").read_text())
bpy.ops.wm.save_as_mainfile(filepath=str(out / "streetkit.blend"), compress=True)
import runpy

runpy.run_path(str(out / "export_streetkit.py"))
