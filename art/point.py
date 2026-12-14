"""Export the raised index of Volt's right glove, palm pivot at the origin."""
import bpy
from math import cos, sin, tau
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
profile = [(0,.04),(.085,.095),(.145,.112),(.2,.11),(.265,.103),(.274,.098),(.285,.102),(.3,.102),(.36,.099),(.423,.091),(.46,.083),(.49,.064),(.507,.043),(.515,.016),(.516,.001)]
verts, faces = [], []
for j,(z,r) in enumerate(profile):
    for i in range(24):
        a = tau*i/24
        verts.append((r*cos(a)+.045*z*z, .9*r*sin(a)-.13*z*z, z))
        if j:
            k = (j-1)*24
            n = (i+1)%24
            faces.append((k+i,k+n,k+n+24,k+i+24))
mesh=bpy.data.meshes.new('Index')
mesh.from_pydata(verts,[],faces)
for p in mesh.polygons:p.use_smooth=True
glove=bpy.data.objects.new('Point',mesh)
bpy.context.collection.objects.link(glove)
mat=bpy.data.materials.new('suit')
mat.use_nodes = True
mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (.01794,.01518,.03703,1)
mesh.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'public/point.glb'),export_format='GLB')
