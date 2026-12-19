# Additional geometry; uses the shared Street Kit mesh and material helpers.
from math import sin, cos

wood = 0x714223
trim = 0xE09246
ruby = 0x952347
jade = 0x207759
leaf = 0x72AB3C
stone = 0x837966
snow = 0xE7FBFF
ice = 0x74BCDB


def spike(x, y, z, r, h, col, n=7, lean=0):
    vs = bmesh.ops.create_cone(
        bm, cap_ends=True, segments=n, radius1=r, radius2=0.02, depth=h
    )["verts"]
    for v in vs:
        v.co += Vector((x + lean * (0.5 + v.co.z / h), -z, y + h * 0.5))
        for f in v.link_faces:
            f.material_index = palette.index(col)


# Machinery, cargo and city traffic
part(0, -1.12, 0, 4.08, 2.21, 2.31, 0x233966, 0.13)
for s in [-1, 1]:
    for k in range(-6, 7):
        part(k * 0.285, -1.1, s * 1.15, 0.17, 1.91, 0.09, M, 0.04)
    for h in (-2.16, -0.09):
        part(0, h, s * 1.14, 4.1, 0.13, 0.11, S)
    part(s * 1.97, -1.1, 0, 0.16, 2.2, 2.32, 0x233966)
    for j in [-1, 1]:
        part(s * 1.92, -1.1, 1.19 * j, 0.12, 2.2, 0.08, G)
        bar(s * 1.27, -1.05, j * 1.26, 0.82, 0.12, trim, s * 0.64)
    part(0, -0.02, s * 0.98, 3.82, 0.04, 0.12, G)
save("container")
part(0, 1, 0, 1.41, 2, 0.82, M, 0.11)
part(0, 1.12, 0.43, 1.18, 1.39, 0.1, K, 0.08)
for k in range(3):
    bar(0, 1.5 - k * 0.31, 0.53, 0.53, 0.14, G, (-1) ** k * 0.88)
for s in [-1, 1]:
    pipe(0.68 * s, 1, 0, 0.1, 2.17, S)
    pipe(0.68 * s, 2.12, 0, 0.12, 0.17, C)
save("relay")
pipe(0, 0.025, 0, 1.53, 0.08, S)
pipe(0, 0.072, 0, 1.4, 0.05, D)
for k in range(8):
    a = k * pi / 4
    mat = (
        Matrix.Translation((0.86 * cos(a), 0.86 * sin(a), 0.126))
        @ Matrix.Rotation(a + 0.35, 4, "Z")
        @ Matrix.Diagonal((0.92, 0.34, 0.04, 1))
    )
    for v in bmesh.ops.create_cube(bm, size=1, matrix=mat)["verts"]:
        for f in v.link_faces:
            f.material_index = palette.index(C)
pipe(0, 0.15, 0, 0.37, 0.14, M)
save("fan")
for drone in [False, True]:
    part(0, 0.42, 0, 2.51, 0.66, 1.05, M, 0.24)
    part(0, 0.82, 0, 1.58, 0.37, 0.89, 0x233966, 0.15)
    bar(0, 0.72, 0.49, 1.55, 0.08, C)
    for s in [-1, 1]:
        bar(s * 0.99, 0.39, 0.53, 0.37, 0.11, G)
        if drone:
            for t in [-1, 1]:
                pipe(s * 1.3, 0.59, t * 0.67, 0.54, 0.18, D)
                pipe(s * 1.3, 0.69, t * 0.67, 0.41, 0.06, P)
        else:
            pipe(s * 0.86, 0.21, 0.39, 0.28, 0.33, D, "z")
            pipe(s * 0.86, 0.21, 0.58, 0.14, 0.04, C, "z")
    save("droneKit" if drone else "taxi")
# Ship, rigging and working guns
for k in range(4):
    part(0, 0.3 + 0.42 * k, 0, 5.32 + k * 0.66, 0.45, 1.87 + k * 0.43, wood, 0.16)
    bar(0, 0.44 + 0.42 * k, 1.0 + k * 0.22, 5.29 + k * 0.65, 0.084, trim)
for j in range(5):
    pipe((j - 2) * 1.18, 1.1, 1.56, 0.28, 0.26, K, "z")
    pipe((j - 2) * 1.18, 1.1, 1.71, 0.14, 0.05, G, "z")
for j in range(-1, 2):
    x = j * 2.15
    h = 6.72 - 1.12 * abs(j)
    pipe(x, (h + 1.6) * 0.5, 0, 0.096, h - 1.6, wood)
    for k in [0, 1]:
        y = h - 0.62 - k * 1.47
        bar(x, y, 0.06, 2.16, 0.12, trim)
        for b in range(7):
            part(
                x + (b - 3) * 0.251,
                y - 0.66,
                0.24 + 0.21 * cos((b - 3) * 0.52),
                0.26,
                1.24,
                0.072,
                ruby if j else snow,
            )
        if not j:
            bar(0, y - 0.67, 0.54, 0.82, 0.17, ruby)
            bar(0, y - 0.67, 0.55, 0.89, 0.17, ruby, pi / 2)
    part(x + 0.44, h - 0.12, 0, 0.94, 0.42, 0.1, R)
save("galleon")
part(0, 0.5, 0, 1.44, 0.8, 1.82, wood, 0.12)
for s in [-1, 1]:
    pipe(0.76 * s, 0.47, 0, 0.46, 0.19, trim, "x")
    pipe(0.87 * s, 0.47, 0, 0.19, 0.06, D, "x")
pipe(0, 1.13, 0.25, 0.47, 2.23, D, "z")
for z in [-0.64, 0.93, 1.32]:
    pipe(0, 1.13, z, 0.51, 0.16, trim, "z")
pipe(0, 1.13, 1.42, 0.32, 0.06, K, "z")
save("cannon")
# Layered temple roofs
for k in range(3):
    y = k * 1.63
    w = 5.5 - k * 1.14
    part(0, y + 0.62, 0, w * 0.67, 1.34, w * 0.49, ruby, 0.12)
    for j in range(-3, 4):
        part(j * w * 0.081, y + 0.66, w * 0.25, w * 0.058, 0.76, 0.11, G)
    for j in range(4):
        part(
            0,
            y + 1.21 + 0.14 * j,
            0,
            w - 0.46 * j,
            0.16,
            w * 0.62 - 0.21 * j,
            0x233966,
            0.06,
        )
    for s in [-1, 1]:
        bar(s * w * 0.5, y + 1.36, w * 0.31, 0.82, 0.17, trim, s * 0.56)
        pipe(s * w * 0.42, y + 0.97, w * 0.31, 0.19, 0.43, R)
    bar(0, y + 1.14, w * 0.31, w, 0.11, G)
spike(0, 4.93, 0, 0.25, 1.42, G)
save("pagoda")
for s in [-1, 1]:
    pipe(s * 1.26, 1.64, 0, 0.18, 3.28, ruby)
    for h in [0.25, 2.71]:
        pipe(s * 1.26, h, 0, 0.235, 0.26, trim)
    pipe(s * 1.69, 2.75, 0, 0.24, 0.66, R)
bar(0, 3.32, 0, 4.6, 0.29, D)
bar(0, 3.09, 0, 4.34, 0.17, G)
bar(0, 2.43, 0, 3.64, 0.15, ruby)
save("gate")
for s in [-1, 1]:
    pipe(s * 1.84, 2, 0, 0.81, 4, S)
    for k in range(5):
        pipe(s * 1.84, 0.47 + 0.78 * k, 0, 0.87, 0.18, R if k % 2 else D)
    pipe(s * 1.84, 4.09, 0, 0.68, 0.12, G)
    pipe(s * 1.84, 4.37, 0, 0.46, 0.43, R)
part(0, 1.59, 0, 3.35, 3.2, 2.6, D, 0.23)
for j in range(-3, 4):
    part(j * 0.42, 1.32, 1.36, 0.26, 1.94, 0.14, R)
for j in range(4):
    bar(0, 0.59 + j * 0.51, 1.5, 3.18, 0.12, M)
save("furnace")
for k in range(5):
    spike(
        (k - 2) * 0.48,
        0,
        sin(k * 6),
        0.62,
        4.26 - abs(k - 2) * 1.06,
        [ice, C, snow, ice, C][k],
        6,
        (k - 2) * 0.45,
    )
save("shards")
pipe(0, 1.31, 0, 0.24, 2.62, wood)
for j in range(3):
    spike(0, 0.69 + j * 0.99, 0, 1.53 - j * 0.27, 2.7, 0x233966)
    spike(0, 0.97 + j * 0.99, 0, 1.49 - j * 0.27, 2.56, snow)
save("fir")
for k in range(5):
    part(0, k * 0.65, 0, 6 - k * 0.82, 0.69, 4 - k * 0.48, stone, 0.14)
part(0, 3.85, 0, 3.38, 2.35, 2.2, jade, 0.28)
for s in [-1, 1]:
    bar(s * 0.8, 4.16, 1.14, 1.07, 0.21, G, s * 0.28)
    part(s * 1.54, 4.37, 0, 0.4, 1.8, 2.42, trim, 0.11)
part(0, 3.37, 1.19, 1.89, 0.5, 0.18, D)
for k in range(-2, 3):
    part(k * 0.33, 3.41, 1.28, 0.19, 0.41, 0.15, snow)
part(0, 5.09, 0, 4.05, 0.34, 2.63, leaf, 0.14)
save("idol")
for k in range(7):
    pipe(k * 0.062, k * 0.46, 0, 0.31, 0.54, wood if k % 2 else trim)
for j in range(10):
    a = j * pi / 5
    for k in range(5):
        mat = (
            Matrix.Translation(
                (
                    0.4 + (0.4 + k * 0.41) * cos(a),
                    (0.4 + k * 0.41) * sin(a),
                    3.17 + 0.61 * sin(0.89 * k) + 0.27 * (j % 2),
                )
            )
            @ Matrix.Rotation(a, 4, "Z")
            @ Matrix.Diagonal((0.65, 0.74 - abs(k - 2) * 0.22, 0.19, 1))
        )
        for v in bmesh.ops.create_cube(bm, size=1, matrix=mat)["verts"]:
            for f in v.link_faces:
                f.material_index = palette.index(jade if j % 2 else leaf)
save("palm")
for j in range(5):
    for k in range(7 + j % 3):
        x = j * 0.62 - 1.25 + 0.13 * sin(k)
        part(x, -0.35 * k, 0, 0.08, 0.42, 0.095, jade)
        bar(x + 0.1 * (-1) ** k, -0.35 * k, 0.1, 0.37, 0.18, leaf, (-1) ** k * 0.59)
save("vines")
