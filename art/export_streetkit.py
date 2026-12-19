"""Export tagged assets from the open Blender file without modifying the source."""

import bpy, bmesh, json, struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
from math import sin, cos

out = Path(__file__).resolve().parent
data = bytearray()
catalog = {}
# Preserve the original byte offsets for already-open clients during updates.
legacy = set(
    "arcade arcadeRose barrel conduit deck freight louver rail ramen sign truss vending vent".split()
)
for obj in sorted(
    bpy.context.scene.objects, key=lambda o: (o.name not in legacy, o.name)
):
    if obj.type != "MESH" or not obj.asset_data:
        continue
    name = obj.name
    bm = bmesh.new()
    bm.from_object(obj, bpy.context.evaluated_depsgraph_get())
    bm.normal_update()
    palette = []
    for material in obj.data.materials:
        bs = material.node_tree.nodes.get("Principled BSDF")
        rgb = bs.inputs["Base Color"].default_value
        color = sum(
            round(min(1, c) ** (1 / 2.2) * 255) << s for c, s in zip(rgb, (16, 8, 0))
        )
        palette.append((color, bs.inputs["Emission Strength"].default_value > 0))
    # Triangulate any concave faces created in Edit Mode.
    bmesh.ops.triangulate(
        bm, faces=[f for f in bm.faces if any(not loop.is_convex for loop in f.loops)]
    )
    tree = BVHTree.FromBMesh(bm)
    indices = []
    vertices = {}
    sun = Vector((-0.43, -0.48, 0.86)).normalized()
    for f in bm.faces:
        n = f.normal
        color, lit = palette[f.material_index]
        # Short hemispheric rays approximate local occlusion in vents, joints and under ledges.
        center = f.calc_center_median() + n * 0.003
        rot = n.to_track_quat("Z", "Y")
        ao = sum(
            tree.ray_cast(
                center,
                rot @ Vector((cos(i * 2.4) * 0.8, sin(i * 2.4) * 0.8, 0.6)),
                0.55,
            )[0]
            is not None
            for i in range(7)
        )
        shade = (
            1
            if lit
            else (0.59 + 0.62 * max(0, n.dot(sun)) + 0.19 * abs(n.x)) * (1 - ao * 0.067)
        )
        rgb = [min(255, int((color >> k & 255) * shade)) for k in [16, 8, 0]]
        ids = []
        for v in f.verts:
            x, y, z = v.co
            key = (round(x * 4096), round(z * 4096), round(-y * 4096), *rgb, int(lit))
            ids.append(vertices.setdefault(key, len(vertices)))
        for j in range(1, len(ids) - 1):
            indices.extend((ids[0], ids[j], ids[j + 1]))
    catalog[name] = [len(data), len(vertices), len(indices)]
    for v in vertices:
        data.extend(struct.pack("<hhhBBBB", *v))
    data.extend(struct.pack("<%dH" % len(indices), *indices))
    bm.free()

(out.parent / "public/streetkit.bin").write_bytes(data)
(out.parent / "src/streetkit.json").write_text(json.dumps(catalog, indent=2) + "\n")
print(catalog)
