"""Generate segmented guardians with animated pivot rigs and world modules."""
import bpy as b, math,json,random
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
root=Path.cwd()
names='titan thorn magmor glacia mechax abyss tempest nexus eclipse omega'.split()
colors='39ecff 9cfe46 ff5315 93faff ffb129 3dffdb f7ff87 ff36ca ffe268 ff305e'.split()
base='515870 397051 702537 688acc 485371 3b477e 556db5 382456 8a6a45 371f42'.split()
def reset(i):
 global mats
 b.ops.wm.read_factory_settings(use_empty=True)
 mats=[]
 for name,h in zip(['stone','gilt','neon','obsidian','chrome','grass','glint','berry'],[base[i],'f0ad48',colors[i],'14162d','b3bfdb','77af2d','fffee2','cd335d']):
  m=b.data.materials.new(name);m.diffuse_color=tuple((int(h[k:k+2],16)/255)**2.2 for k in (0,2,4))+(1,);m.use_nodes=True;m.node_tree.nodes.get("Principled BSDF").inputs[0].default_value=m.diffuse_color;mats.append(m)
def group(name,pos=(0,0,0),parent=None):
 o=b.data.objects.new(name,None);b.context.collection.objects.link(o);o.parent=parent;o.location=pos;return o
def piece(parent,mat,p,s,form='orb',angle=0,n=12):
 if form=='ring':b.ops.mesh.primitive_torus_add(major_radius=.89,minor_radius=.11,major_segments=28,minor_segments=7)
 elif form=='slab':b.ops.mesh.primitive_cube_add()
 elif form=='spire':b.ops.mesh.primitive_cone_add(vertices=n,radius1=1,radius2=.03,depth=2)
 elif form=='disk':b.ops.mesh.primitive_cylinder_add(vertices=n)
 elif form=='rock':b.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
 else:b.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=9)
 o=b.context.object;o.scale=s;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if form in ('disk','slab'):
  mod=o.modifiers.new('Rolled edge','BEVEL');mod.width=min(s)*.38;mod.segments=2;b.ops.object.modifier_apply(modifier=mod.name)
 if form!='rock':
  for f in o.data.polygons:f.use_smooth=True
 o.data.materials.append(mats[mat]);o.parent=parent;o.location=p;o.rotation_euler=(pi/2 if form=='ring' else 0,angle,0)
 return o
def merge(parent):
 children=[o for o in parent.children if o.type=='MESH']
 if not children:return
 b.ops.object.select_all(action='DESELECT')
 for o in children:o.select_set(True)
 b.context.view_layer.objects.active=children[0];b.ops.object.join();b.context.object.name=parent.name+'Shell'
def save(name):
 b.ops.wm.save_as_mainfile(filepath=str(root/'art'/('story-'+name+'.blend')))
 b.ops.export_scene.gltf(filepath=str(root/'public'/('story-'+name+'.glb')),export_format='GLB',export_texcoords=False,export_animations=False,export_cameras=False)
bank=[]
for i,name in enumerate(names):
 reset(i)
 main=group('Warden')
 torso=group('Torso',(0,0,2.15),main)
 head=group('Mask',(0,-.13,1.7),torso)
 broad=[1.15,.86,1.06,.8,1.18,.91,.92,.78,.98,1.08][i]
 shell='slab' if i in [0,4] else 'rock' if i in [2,1,3] else 'orb'
 arms=[]
 for k in [-1,1]:
  arm=group('Arm'+('L' if k<0 else 'R'),(k*1.64*broad,0,.76),torso);arms.append(arm)
  for z,r,m in [(-.24,.46,3),(-.73,.45,1),(-1.16,.55,0),(-1.57,.59,1),(-1.7,.52,2)]:piece(arm,m,(k*.21,0,z),(r,r,.14 if m else .55),'disk')
  piece(arm,0,(0,0,0),(.77,.85,.76),shell)
  piece(arm,1,(0,-.73,0),(.38,.16,.38),'ring')
  piece(arm,2,(0,-.73,0),(.22,.14,.22))
  piece(arm,3,(k*.2,-.08,-2.02),(.61,.56,.55),shell)
  for j in range(4):piece(arm,0,(k*(j*.26-.2),-.46,-2.18+abs(j-1.5)*.08),(.15,.27,.37),'slab',k*.08)
  for j in range(3):piece(arm,5 if i in [0,1] else 2,(k*(.23+j*.23),0,.53-j*.11),(.19,.35,.24+.14*((i+j)%4)),'spire',k*(.24+.23*j),6)
  piece(main,3,(k*.71,0,1.12),(.49,.51,.85),'disk')
  piece(main,1,(k*.71,0,.8),(.58,.58,.12),'disk')
  piece(main,0,(k*.75,-.22,.46),(.64,.88,.46),'slab')
  piece(main,1,(k*.75,-.22,.14),(.66,.9,.1),'slab')
  if i in [1,6,8,9]:
   for j in range(6):piece(torso,1 if j%2 else (5 if i==1 else 2),(k*(1.55+.2*j),.52,1.5-.34*j),(.37,.18,1.57-.09*j),'spire',k*(.68+j*.19),6)
  if i in [5,7]:
   for j in range(13):piece(torso,0 if j%3 else 2,(k*(1.13+j*.16),.37,-.47+.5*cos(j*.49)),(.34-j*.015,)*3)
  merge(arm)
 piece(torso,3,(0,0,.16),(1.48*broad,.84,1.38),shell)
 for z,r in [(-.57,1),(-.28,1.22),(.07,1.34),(.56,1.59),(.98,1.44)]:
  piece(torso,0,(0,0,z),(r*broad,.96,.27),'disk',0,10)
  piece(torso,1,(0,0,z-.2),(r*broad,.98,.055),'disk')
 for j,m in enumerate([1,3,2]):piece(torso,m,(0,-1,.29),(.79-.13*j,)*3,'ring')
 piece(torso,2,(0,-1.08,.29),(.33,.25,.44),'rock')
 piece(head,0,(0,0,.33),(1.17,.89,1.03),shell,n=24)
 piece(head,3,(0,-.68,.31),(1.09,.41,.63),'slab')
 for k in [-1,1]:
  piece(head,2,(k*.47,-1.09,.36),(.36,.09,.15),'orb',-k*.32)
  piece(head,6,(k*.44,-1.166,.35),(.18,.06,.08),'orb',-k*.32)
  piece(head,1,(k*.51,-1.02,.66),(.61,.13,.12),'slab',-k*.3)
  for j in range(3):piece(head,4 if i==4 else 1,(k*(.17+.2*j),-1,-.18+.06*j),(.057,.08,.18),'slab',k*.28)
  for j in range(1+i%4):piece(head,5 if i==0 else (1 if i%2 else 2),(k*(.75-j*.21),0,1.23),(.24,.32,.46+.19*((j+i)%4)),'spire',k*(.58-.2*j),6)
 if i in [3,6,8,9]:
  for j in range(2):piece(head,[1,2][j],(0,.99,.45),(1.6+.35*j,)*3,'ring')
 if i==4:
  for j in range(12):piece(head,1,(1.35*cos(j*pi/6),.32,.28+1.35*sin(j*pi/6)),(.21,.22,.25),'slab',-j*pi/6)
 if i==0:
  for j in range(17):piece(head,5,(cos(j*4)*.97,sin(j*4)*.68,1.29),(.26,.28,.18),'rock')
 # Unique silhouette, scaled and articulated with the mask and shoulders
 if i==0:
  for k in [-1,1]:
   for j in range(6):
    piece(head,5,(k*1.08,-.15+j*.12,1-j*.12),(.19,.22,.35),'rock')
    piece(torso,5,(k*(.67+.08*j),-.78,.84-j*.09),(.085,.12,.1+j*.05),'spire',pi,6)
 elif i==1:
  for k in [-1,1]:
   for j in range(6):
    piece(head,0,(k*(.96+j*.17),.23,1.18+j*.22),(.18-j*.016,.15,.32),'disk',k*.63,7)
    piece(head,5,(k*(.96+j*.17),.25,1.54+j*.22),(.14,.15,.39),'spire',-k*.46,6)
 elif i==2:
  for j in range(12):
   piece(torso,2,(1.08*cos(j*pi/6),1,1.91+sin(j*pi/6)),(.27,.25,1.85+sin(7*j)*.7),'spire',cos(j*pi/6)*.74,6)
 elif i==3:
  for j in range(13):
   a=j*pi/12
   piece(head,4 if j%2 else 2,(2.06*cos(a),.68,2.06*sin(a)+.21),(.19,.16,.86 if j%2 else .62),'spire',pi/2-a,5)
 elif i==4:
  for k in [-1,1]:
   for j in range(3):
    for h,m in [(0,3),(.66,1),(.8,2)]:piece(torso,m,(k*(1.21+.36*j),.68,1.92+h-.34*j),(.2,.2,.8 if h==0 else .09),'disk',0,10)
 elif i==5:
  for k in [-1,1]:
   for j in range(8):piece(head,4,(k*(1.07+j*.12),0,.9-.23*j),(.12,.34,.71-j*.055),'spire',k*1.1,5)
 elif i==6:
  for j in range(3):
   o=piece(head,2,(0,0,1.71+j*.24),(1.58-j*.33,)*3,'ring');o.rotation_euler.x=.15
 elif i==7:
  for k in [-1,1]:
   for j in range(9):piece(head,3 if j%2 else 0,(k*(1.22+.09*j),.21,1-j*.34),(.28,.48,.86),'spire',k*2.55,6)
 elif i==8:
  for j in range(18):piece(head,1,(2.13*cos(j*pi/9),.65,2.13*sin(j*pi/9)+.42),(.12,.23,.46),'spire',pi/2-j*pi/9,6)
 elif i==9:
  for k in [-1,1]:
   for j in range(4):piece(head,1,(k*(.25+j*.37),-.22,1.58),(.26,.28,1.07-j*.13),'spire',k*(.12+.16*j),4)
  piece(head,2,(0,-.98,1.22),(.32,.22,.58),'rock')
 for part in [main,torso,head]:merge(part)
 scene=b.context.scene;scene.frame_end=120
 nodes=[torso,head]+arms
 for frame,angles in [(1,[0,0,-6,6]),(19,[4,-7,-14,14]),(37,[0,0,-6,6]),(53,[-15,16,-125,125]),(57,[23,-14,21,-21]),(73,[0,0,-6,6]),(87,[-12,18,-76,76]),(99,[6,-8,-12,12]),(120,[59,32,9,-9])]:
  for j,o in enumerate(nodes):
   a=angles[j];o.rotation_euler=(math.radians(a if j<2 else -abs(a)*(.49+.06*i)),math.radians(a if j>=2 else (i-4)*sin(frame*.17)),0)
   o.keyframe_insert(data_path='rotation_euler',frame=frame)
 rows=[]
 for f in range(1,121):
  scene.frame_set(f);rows.append([round(math.degrees(a),2) for o in nodes for a in o.rotation_euler[:2]])
 bank.append(rows);scene.frame_set(1);save(name)
(root/'src'/'warden.json').write_text(json.dumps(bank,separators=(',',':')))
reset(0)
for i in range(10):
 for t,col in enumerate([base[i],colors[i]]):
  m=b.data.materials.new(('stone' if not t else 'neon')+str(i));m.diffuse_color=tuple((int(col[k:k+2],16)/255)**2.2 for k in (0,2,4))+(1,);m.use_nodes=True;m.node_tree.nodes.get("Principled BSDF").inputs[0].default_value=m.diffuse_color;mats.append(m)
 o=group('Land'+str(i));mat=8+2*i
 for z,r,d,m in [(-.74,4.15,.38,mat),(-.43,4.77,.11,1),(-.22,5,.18,mat),(-.035,5,.04,5 if i<2 else 1)]:
  piece(o,m,(0,0,z),(r,2.65,d),'slab')
 for j in range(15):
  x=(j-7)*.61;piece(o,mat,(x,0,-1.06),(.64,2,.42+abs(sin(j*12+i))*.94),'rock')
 for j in range(-4,5):
  piece(o,mat+1,(j,-2.6,-.24),(.33,.08,.07),'slab')
  piece(o,1,(j,-2.59,-.26),(.098,.12,.24),'slab',.55)
 for k in [-1,1]:
  piece(o,1,(k*1.25,-2,-.8),(1.42,.17,.1),'slab',-k*.24)
 piece(o,1,(0,-2.27,-.99),(.65,)*3,'ring')
 piece(o,mat+1,(0,-2.32,-.99),(.39,.33,.63),'rock')
 merge(o)
for i in range(5):
 o=group('Gift'+str(i))
 for k in [-1,1]:
  for j in range(5):
   piece(o,1 if j%2 else 9+i*2,(k*(.28+.14*j),0,.06*j),(.12,.13,.31+.11*sin(j+i)),'spire',k*(.45+.18*j),6)
 piece(o,1,(0,0,0),(.35,)*3,'ring');piece(o,9+2*i,(0,0,0),(.21,.2,.28),'rock');merge(o)
o=group('Chest')
for z,h in [(.32,.31),(.8,.18)]:piece(o,3,(0,0,z),(.8,.48,h),'slab')
for x in [-.66,0,.66]:piece(o,1,(x,0,.5),(.08,.52,.52),'slab')
piece(o,2,(0,-.56,.48),(.18,.1,.19),'rock');merge(o)
o=group('Gate')
for j in range(3):piece(o,[1,3,2][j],(0,0,2.63),(2.8-j*.28,)*3,'ring')
for j in range(12):piece(o,2,(2.8*cos(j*pi/6),0,2.63+2.8*sin(j*pi/6)),(.17,.24,.28),'rock')
merge(o)
for i in range(10):
 mat=8+2*i
 o=group('Relic'+str(i))
 if i in [0,4,8]:
  for k in [-1,1]:
   for j in range(3):
    x=k*(2.36+j*.57)
    piece(o,mat if i==4 else 4,(x,0,2.47),(.42,.43,2.45),'disk')
    for z in [.36,4.78]:piece(o,1,(x,0,z),(.54,.54,.24),'disk')
  for j in range(13):
   a=j*pi/12
   piece(o,mat if i==4 else 4,(2.91*cos(a),0,5+2.91*sin(a)),(.35,.64,.61),'slab',-a)
  piece(o,mat+1,(0,0,4),(1.41,)*3,'ring')
  piece(o,1,(0,0,3.95),(.52,.47,1.24),'rock')
 elif i in [1,5]:
  for j in range(7):
   x=cos(j*3.3)*.46
   piece(o,mat,(x,0,.57+j*.93),(.74-j*.056,.7,.85),'rock')
   for k in [-1,1]:
    if j>2:
     piece(o,mat,(x+k*1.15,0,j*1.03),(.21,.34,1.84),'disk',k*1.01,7)
     for a in range(4):
      piece(o,5 if i==1 else (7 if a%2 else mat+1),(x+k*(2+.61*cos(a*3)),sin(a),j*1.02+1+.53*sin(a)),(1.37 if i==1 else .35,1,1.26),'rock')
 else:
  for j in range(13):
   x=(j-6)*.56;h=1.68+cos(j*1.6)*1.25+2*(1-abs(x)/4)
   piece(o,mat+1 if j%3==0 else mat,(x,0,h*.6),(.47,.52,h),'spire',x*.12,6)
  for j in range(3):piece(o,1 if j==0 else mat+1,(0,.6,4),(1.38+j*.48,)*3,'ring')
 merge(o)
save('kit')
