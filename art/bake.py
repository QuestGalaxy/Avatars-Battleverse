from mathutils.bvhtree import BVHTree
# Bake sky visibility and key light into COLOR_0, packing animated surface IDs in alpha.
# One vertex palette per module keeps the entire building in one draw.
baked='SunCourt' if id==0 else 'Realm'+str(id)
mat(baked,'ffffff')
rays=[V(v).normalized() for v in [(.7,-.32,.91),(-.65,-.6,.8),(.2,-1,.32),(0,.45,1),(-.9,-.24,.1)]]
for ob in b.context.scene.objects:
 mesh=ob.data
 tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
 color=mesh.color_attributes.new(name='Court',type='BYTE_COLOR',domain='CORNER')
 bake=[]
 for v in mesh.vertices:
  p=v.co+V((0,-.035,.044))
  hits=[tree.ray_cast(p,d,5 if i==0 else 1.36)[0]!=None for i,d in enumerate(rays)]
  bake.append((1-.085*sum(hits))*(.78 if hits[0] else 1))
 for face0 in mesh.polygons:
  m=mesh.materials[face0.material_index]
  alpha={'cascade':.18,'river':.18,'glint':.54,'prism':.87,'banner':.36,'fall':.18,'silk':.36,'neon':.54,'flame':.54,'sun':.72,'steel':.72,'gold':.72,'leaf':.87,'grass':.87,'fern':.87,'rose':.87,'peach':.87}.get(m.name,1)
  if id==2 and m.name=='core':alpha=.54
  if id==3 and m.name in ('glass','steel'):alpha=.87
  rgb=[u**.4545 for u in m.diffuse_color[:3]]
  for i in face0.loop_indices:
   f=bake[mesh.loops[i].vertex_index] if alpha not in [.18,.54] else 1
   color.data[i].color=tuple(u*f for u in rgb)+(alpha,)
 mesh.materials.clear();mesh.materials.append(mats[baked])
