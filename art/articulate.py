"""Rig individual glove segments on refined avatars. Follow with motion and expressions."""
import bpy as b
from pathlib import Path
root=Path.cwd()
for hero in ['volt','fury','aero','ion','blaze']:
 b.ops.wm.open_mainfile(filepath=str(root/'art'/f'{hero}.blend'))
 mesh=b.data.objects[hero];rig=b.data.objects['VoltRig']
 if mesh.vertex_groups.get("Digit0R"):continue
 b.context.view_layer.objects.active=rig;b.ops.object.mode_set(mode='EDIT')
 edit=rig.data.edit_bones
 for k,s in [('L',-1),('R',1)]:
  for j in range(5):
   bone=edit.new('Digit'+str(j)+k);bone.parent=edit['Hand'+k]
   bone.head=(s*(1.057 if j<4 else .89),-.665,1.19+(j-1.5)*.098 if j<4 else 1.225)
   bone.tail=bone.head+edit['Hand'+k].vector.normalized()*.093
 b.ops.object.mode_set(mode='OBJECT')
 for k in ['L','R']:
  old=mesh.vertex_groups['Hand'+k]
  fingers=[mesh.vertex_groups.new(name='Digit'+str(j)+k) for j in range(5)]
  ids=set(v.index for v in mesh.data.vertices if any(g.group==old.index and g.weight>.999 for g in v.groups))
  adj={n:set() for n in ids}
  for edge in mesh.data.edges:
   a,z=edge.vertices
   if a in ids and z in ids:adj[a].add(z);adj[z].add(a)
  while ids:
   todo=[ids.pop()];part=[]
   while todo:
    a=todo.pop();part.append(a);todo.extend(adj[a]&ids);ids.difference_update(adj[a])
   x,y,z=[sum(mesh.data.vertices[a].co[i] for a in part)/len(part) for i in range(3)]
   if y>-.684 or len(part)<50:continue
   idx=4 if abs(x)<.965 else max(0,min(3,round((z-1.19)/.098+1.5)))
   old.remove(part);fingers[idx].add(part,1,'REPLACE')
   for a in part:
    v=mesh.data.vertices[a];v.co.y-=.012
  weights=[sum(any(g.group==f.index for g in v.groups) for v in mesh.data.vertices) for f in fingers]
  print('DIGITS',hero,k,weights);assert min(weights)>0
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(root/'art'/f'{hero}.blend'))
 b.ops.export_scene.gltf(filepath=str(root/'public'/f'{hero}.glb'),export_animations=False,export_texcoords=False)
