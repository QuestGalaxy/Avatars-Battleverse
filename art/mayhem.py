"""Blender relic dioramas. Run from the project root with blender -b -P art/mayhem.py."""
import bpy as b
from pathlib import Path
from math import pi, sin, cos
b.ops.wm.read_factory_settings(use_empty=True)
colors=['101335','ffae1a','fffdde','44ebff','c033ff','ff346e','3effa0']
mats=[]
for i,c in enumerate(colors):
 m=b.data.materials.new(['base','gold','ivory','neon','violet','coral','mint'][i]);m.diffuse_color=(*[int(c[k:k+2],16)/255 for k in (0,2,4)],1);mats.append(m)
def shape(kind,x,z,w,h,col,angle=0,y=0):
 if kind=='ring':b.ops.mesh.primitive_torus_add(major_radius=1,minor_radius=.13,major_segments=24,minor_segments=6)
 elif kind=='gem':b.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
 else:b.ops.mesh.primitive_cube_add()
 o=b.context.object;o.parent=root;o.location=(x,y,z);o.scale=(w,h,.18) if kind=='ring' else (w,min(w,.21),h);o.rotation_euler=(pi/2 if kind=='ring' else 0,angle,0);o.data.materials.append(mats[col])
 if kind=='box':
  bevel=o.modifiers.new('Edge','BEVEL');bevel.width=.18;bevel.segments=2
for i in range(11):
 root=b.data.objects.new('Relic'+str(i),None);b.context.collection.objects.link(root)
 if i in (0,1):
  shape('box',0,-.25,.085,.52,1)
  shape('gem',0,-.73,.14,.12,4)
  shape('box',0,.14,.38,.08,1)
  if not i:
   shape('box',0,.43,.61,.29,0)
   for x in [-.48,.48]:shape('box',x,.43,.1,.34,1)
   shape('gem',0,.43,.21,.23,3,y=-.2)
  else:
   shape('gem',0,.61,.14,.54,3);shape('gem',0,.59,.05,.42,2,y=-.11)
 elif i in (2,6,7,9):
  shape('gem',0,0,.46,.72 if i==9 else .46,[0,0,4,0,0,0,3,0,0,6][i])
  shape('ring',0,0,.64,.64,1 if i!=7 else 4)
  shape('ring',0,0,.81,.23,3 if i!=7 else 5,.45)
  for j in range(4):shape('gem',.64*cos(j*pi/2),.64*sin(j*pi/2),.075,.13,2,j*pi/2)
 elif i==3:
  shape('box',0,-.26,.13,.27,0,.23)
  shape('box',0,.1,.54,.23,3)
  for x in (-.4,0,.4):shape('box',x,.1,.075,.32,2)
  shape('gem',.58,.1,.26,.18,3)
 elif i==4:
  for x in [-.32,.28]:
   shape('box',x,0,.21,.35,5);shape('box',x+.08,-.32,.3,.13,1);shape('gem',x,-.59,.11,.21,3)
 elif i==5:
  shape('gem',0,-.1,.47,.5,5);shape('box',0,.41,.17,.21,3);shape('box',0,.64,.21,.08,1);shape('box',0,-.1,.21,.06,2,y=-.21);shape('box',0,-.1,.06,.21,2,y=-.21)
 elif i==8:
  shape('box',0,0,.044,.82,1,.36)
  for j in range(5):
   for sign in [-1,1]:shape('gem',sign*.16+(j-2)*.079,(j-2)*.21,.09,.28,5 if j<3 else 1,.36+.7*sign)
 else:
  shape('box',0,0,.65,.48,0)
  for x in (-.55,.55):shape('box',x,0,.085,.5,1)
  shape('box',0,.09,.68,.066,1,y=-.2);shape('gem',0,.09,.18,.21,3,y=-.29)
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(Path.cwd()/'art/mayhem.blend'))
b.ops.export_scene.gltf(filepath=str(Path.cwd()/'public/mayhem.glb'),export_apply=True,export_animations=False)
# Bake the ten distinct equip and attack arcs. Position relative to the fighter.
import json
tracks=[]
for i in range(10):
 ob=b.data.objects['Relic'+str(i)]
 ob.animation_data_create()
 act=b.data.actions.new('Equip '+str(i));ob.animation_data.action=act
 reach=[2.7,2.95,1.2,2.1,.6,1.05,1.6,1.3,.7,1][i]
 height=[1.4,2,3.8,1.8,.42,2.9,2.1,3.5,3.9,3.1][i]
 for t,x,z,a in [(0,1.4,1.45,18),(5,.55,2.76,-36),(9,reach,height,[84,60,178,0,-33,45,0,133,17,86][i]),(13,reach*.93,height-.17,85 if i in (0,1) else 0),(24,1.4,1.45,18)]:
  ob.location=(x,0,z);ob.rotation_euler.y=a*pi/180
  ob.keyframe_insert(data_path='location',frame=t+1)
  ob.keyframe_insert(data_path='rotation_euler',frame=t+1)
 keys=[]
 for frame in range(1,26):
  b.context.scene.frame_set(frame);keys.append([round(v,3) for v in (ob.location.x,ob.location.z,ob.rotation_euler.y*180/pi)])
 tracks.append(keys)
b.context.scene.frame_start=1;b.context.scene.frame_end=25;b.context.scene.render.fps=60
b.ops.wm.save_as_mainfile(filepath=str(Path.cwd()/'art/mayhem.blend'))
(Path.cwd()/'src/relicMotion.ts').write_text('// Blender output from art/mayhem.py\nexport const relicMotion='+json.dumps(tracks)+';\n')
