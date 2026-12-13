# Run with blender -b -t 4 -P art/build.py from project root
import bpy as b, math, random, os
from math import sin,cos,pi,sqrt
from mathutils import Vector as V
random.seed(23)
r=random.uniform
tau=2*pi
def xyz(v):return v[0],-v[2],v[1]
def reset():
 b.ops.wm.read_factory_settings(use_empty=True)
 global mats,verts,faces,ids,weights,bones,owner
 mats={};verts=[];faces=[];ids=[];weights=[];bones={};owner=None
def mat(n,c):
 m=b.data.materials.new(n)
 m.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1,)
 m.use_nodes=True;m.node_tree.nodes.get("Principled BSDF").inputs[0].default_value=m.diffuse_color
 mats[n]=m
def joint(n,p,parent=None):
 global owner
 bones[n]=(p,parent);owner=n
def vertex(p,w=None):
 verts.append(xyz(p));weights.append(w or {owner:1});return len(verts)-1
def face(m,*a):faces.append(a);ids.append(list(mats).index(m))
def grid(m,fn,n,h,wrap=True,w=None):
 prev=[]
 for j in range(h+1):
  v=j/h
  row=[vertex(fn(i/n,v),w(v) if w else None) for i in range(n+int(not wrap))]
  if j:
   for i in range(n):
    k=(i+1)%len(row);face(m,prev[i],prev[k],row[k],row[i])
  prev=row
def sp(x,e):return math.copysign(abs(x)**e,x)
def orb(m,p,s,e=1,n=24,h=14,turn=0):
 def fn(u,v):
  a=tau*u;t=(v-.5)*3.14
  x=s[0]*sp(sin(a)*cos(t),e);z=s[2]*sp(cos(a)*cos(t),e)
  return p[0]+x*cos(turn)+z*sin(turn),p[1]+s[1]*sp(sin(t),e),p[2]+z*cos(turn)-x*sin(turn)
 grid(m,fn,n,h)
def pipe(m,path,size,n=8,loop=False):
 path=list(map(V,path));a=V((0,0,1))
 frames=[]
 for i,p in enumerate(path):
  d=(path[(i+1)%len(path) if loop else min(i+1,len(path)-1)]-path[i-1 if i or loop else 0]).normalized()
  if abs(a.dot(d))>.98:a=V((1,0,0))
  c=d.cross(a).normalized();a=c.cross(d).normalized();frames.append((a,c))
 def fn(u,v):
  i=round(v*(len(path)-int(not loop)))%len(path);a,c=frames[i]
  return path[i]+(a*cos(tau*u)+c*sin(tau*u))*(size(v) if callable(size) else size)
 grid(m,fn,n,len(path)-int(not loop))
def ring(m,p,rad,width,turn=0,n=44):
 pipe(m,[(p[0]+rad*cos(t)*cos(turn),p[1]+rad*sin(t),p[2]-rad*cos(t)*sin(turn)) for t in [i*tau/n for i in range(n)]],width,10,True)
def finish(name):
 mesh=b.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 ob=b.data.objects.new(name,mesh);b.context.collection.objects.link(ob)
 for m in mats.values():mesh.materials.append(m)
 for f,i in zip(mesh.polygons,ids):f.material_index=i;f.use_smooth=(name not in ('arena','tokyo','inferno','crystal') or list(mats)[i].startswith('grass'))
 if bones:
  arm=b.data.armatures.new('StormRig');rig=b.data.objects.new('VoltRig',arm);b.context.collection.objects.link(rig)
  b.context.view_layer.objects.active=rig;b.ops.object.mode_set(mode='EDIT')
  for n,(p,parent) in bones.items():
   bone=arm.edit_bones.new(n);bone.head=xyz(p);bone.tail=bone.head+V((0,.18,0))
   if parent:bone.parent=arm.edit_bones[parent]
  b.ops.object.mode_set(mode='OBJECT')
  ob.modifiers.new('Skin','ARMATURE').object=rig
  groups={n:ob.vertex_groups.new(name=n) for n in bones}
  for i,w in enumerate(weights):
   for key,val in w.items():
    if val:groups[key].add([i],val,'REPLACE')
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/'+name+'.blend'))
 b.ops.export_scene.gltf(filepath=os.path.abspath('public/'+name+'.glb'),export_animations=False,export_texcoords=False)
reset()
for n,c in dict(suit='292639',edge='494357',sole='141223',cape='211932',gold='efac35',chrome='b8a6ac',silver='aaa4b8',face='ffb52c',white='efe4dc',iris='233554',pupil='070619',glint='a8ffff',heart='fff9cd',rose='ff1239',lip='3e1020').items():mat(n,c)
joint('Hip',(0,.54,0));orb('suit',(0,.65,0),(.79,.48,.56),.82)
joint('Chest',(0,.68,0),'Hip')
def torso(u,v):
 a=tau*u;w=.8-.14*v+.04*cos(v*tau)
 return w*sin(a),.52+v*1.04,(.59-.1*v)*cos(a)
grid('suit',torso,48,14)
# Ribbed collar and tailored back yoke
for j in range(3):
 pipe('edge' if j==1 else 'cape',[(.74*sin(t),1.352+.039*j-.089*cos(t),.557*cos(t)) for t in [i*tau/40 for i in range(40)]],.048,7,True)
for side in [-1,1]:
 for i in range(10):
  v=.12+.062*i
  pipe('edge',[torso(side*(.099+.018*cos(a*pi)),a) for a in (v,v+.033)],.009,5)
for v in [.05,.92]:pipe('edge',[torso(i/48,v) for i in range(48)],.016,6,True)
for s in [-1,1]:
 pipe('edge',[torso(s*(.115+.018*cos(i/10*pi)),i/10) for i in range(11)],.013)
 orb('gold',(s*.626,.82,.357),(.075,.089,.05),n=12,h=8)
 orb('sole',(s*.626,.82,.39),(.055,.063,.04),n=12,h=8)
def heart(t):
 x=.265*sin(t)**3;y=.016*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))
 return x,1.04+y,.619-.36*x*x-.09*y
for m,w in [('rose',.068),('heart',.036)]:
 pipe(m,[(x,y,z+(.039 if m=='heart' else 0)) for x,y,z in map(heart,[i*tau/64 for i in range(64)])],w,8,True)
joint('Mantle',(0,1.43,-.34),'Chest');joint('Hem',(0,1,-.95),'Mantle')
def cloak(u,v):
 x=2*u-1
 return x*(1.38-.76*v),.51+.90*v+.19*sin(7*u+v*6)*(1-v)+.13*x*x,-.31-2.15*(1-v)**1.42+.12*cos(12*u)*(1-v)+.17*x*x
grid('cape',cloak,32,18,False,lambda v:{'Hem':1-v,'Mantle':v})
pipe('edge',[cloak(i/32,0) for i in range(33)],.018)
for s,k in [(-1,'L'),(1,'R')]:
 joint('Thigh'+k,(s*.42,.63,0),'Hip')
 orb('suit',(s*.548,.434,0),(.385,.38,.404),.83)
 joint('Boot'+k,(s*.6,.31,0),'Thigh'+k)
 orb('sole',(s*.65,.069,.107),(.427,.069,.518),.63)
 orb('suit',(s*.65,.207,.08),(.416,.227,.507),.77)
 pipe('edge',[(s*.65+.381*sin(a*.157),.28,.061+.45*cos(a*.157)) for a in range(40)],.015,6,True)
 joint('Arm'+k,(s*.60,1.24,0),'Chest')
 orb('suit',(s*.79,1.14,.07),(.326,.263,.269))
 joint('Elbow'+k,(s*.938,1.092,.135),'Arm'+k)
 # Soft bridge between upper sleeve and cuff
 def sleeve(u,v):
  return s*(.804+.216*v)+.218*sin(tau*u),1.116+.21*cos(tau*u),.025+.339*v
 grid('suit',sleeve,20,6,True,lambda v:{'Arm'+k:1-v,'Elbow'+k:v})
 orb('suit',(s*1.003,1.112,.28),(.257,.244,.275))
 orb('gold',(s*1.04,1.138,.432),(.262,.256,.085),.7)
 pipe('edge',[(s*1.04+.217*cos(a),1.138+.21*sin(a),.497) for a in [i*tau/28 for i in range(28)]],.022,6,True)
 joint('Hand'+k,(s*1.046,1.155,.5),'Elbow'+k)
 orb('suit',(s*1.052,1.19,.613),(.259,.25,.221),.82)
 for j in range(4):
  y=1.19+(j-1.5)*.098
  orb('suit',(s*1.057,y,.756-.024*(j-1.5)**2),(.19-.018*abs(j-2),.073,.102),.84,14,8)
 orb('suit',(s*.889,1.225,.759),(.105,.142,.108),.89,16,10)
 # Dual-weight gussets span the maximal extension of wrist, hip and ankle.
 def bridge(parent,child,start,end,radius):
  def profile(u,v):
   centre=V(start).lerp(V(end),v)
   return centre+V((s*.42*cos(tau*u),sin(tau*u),cos(tau*u)))*radius*(1-.12*sin(pi*v))
  grid('suit',profile,16,6,True,lambda v:{parent:1-v,child:v})
 bridge('Elbow'+k,'Hand'+k,(s*1.02,1.12,.29),(s*1.055,1.189,.61),.194)
 bridge('Hip','Thigh'+k,(s*.4,.663,.01),(s*.54,.46,0),.265)
 bridge('Thigh'+k,'Boot'+k,(s*.55,.44,0),(s*.65,.235,.081),.248)
 bridge('Chest','Arm'+k,(s*.52,1.26,.02),(s*.8,1.14,.07),.193)
joint('Head',(0,1.55,0),'Chest')
# rounded capsule mask with separate cropped velvet and fibre crown
def skull(u,v,d=0):
 a=tau*u;t=(v-.5)*pi
 return (1.39+d)*sp(sin(a)*cos(t),.727),2.603+(1.193+d)*sp(sin(t),.727),(1.12+d)*sp(cos(a)*cos(t),.727)
grid('suit',skull,72,36)
grid('gold',lambda u,v:skull(u,.427+.032*v,.012),72,3)
grid('silver',lambda u,v:skull(u,.557+.4429*v,.023),72,20)
joint('Crown',(0,3.33,0),'Head')
for i in range(7200):
 u=r(0,1);v=r(.558,.965);p=V(skull(u,v,.021));d=V(skull(u,v,.062))-p
 a=V((cos(tau*u),0,-sin(tau*u)))*.009
 face('silver',vertex(p-a),vertex(p+a),vertex(p+d*r(.31,1.18)+V((r(-.015,.024),.006,r(-.011,.011)))))
owner="Head"
def jaw(u,v):
 a=(u-.5)*1.64*sin(v*pi*.57)**.55
 return skull(a/tau,.215+.22*v,.022)
grid('face',jaw,40,14,False)
joint('Mouth',(0,1.737,.858),'Head')
pipe('lip',[(x,1.735-.62*x*x,.964-.34*x*x) for x in [i*.015 for i in range(-10,11)]],lambda t:.004+.015*sin(pi*t))
for s,k in [(-1,'L'),(1,'R')]:
 owner='Head';ang=s*.208
 def at(x,y,z):return s*.556+x*cos(ang)+z*sin(ang),2.245+y,1.035+z*cos(ang)-x*sin(ang)
 orb('sole',at(0,0,0),(.504,.5,.19),.85,36,18,ang)
 for m,rad,w,z in [('chrome',.443,.064,.118),('sole',.385,.024,.151),('chrome',.473,.018,.171),('chrome',.394,.013,.171)]:
  ring(m,at(0,0,z),rad,w,ang)
 for i in range(24):
  a=i*pi/12
  orb('gold' if i%6==0 else 'sole',at(.471*cos(a),.471*sin(a),.188),(.009,.009,.007),n=6,h=4)
 for angle in [.18,2.97,4.73]:
  orb('sole',at(.451*cos(angle),.451*sin(angle),.184),(.022,.022,.01),n=8,h=6)
 joint('Eye'+k,at(0,0,.13),'Head')
 orb('white',at(0,0,.085),(.393,.39,.24),1,32,16,ang)
 joint('Look'+k,at(0,0,.288),'Eye'+k)
 for m,rad,z in [('iris',.226,.296),('pupil',.176,.332)]:
  orb(m,at(-s*.046,.026,z),(rad,rad,.077),1,28,16,ang)
 for x,y,rad in [(-.067,.124,.061),(.067,.088,.022),(.109,-.05,.012)]:
  orb('glint',at(x-s*.046,y,.39),(rad,rad,.025),1,12,8,ang)
 joint('Lid'+k,at(0,.314,.297),'Head')
 pipe('edge',[at(t,.365-.97*t*t,.297-.31*t*t) for t in [i*.021 for i in range(-14,15)]],lambda u:.004+.028*sin(u*pi))
 owner='Look'+k
 for j in range(27):
  a=j*tau/27
  pipe('iris' if j%3 else 'chrome',[at(-s*.046+rr*cos(a),.026+rr*sin(a),.357-.13*(rr-.17)) for rr in (.173,.197)],.004,4)
 owner='Head'
 for j in range(5):
  pipe('edge',[at(.535*s,.069-j*.039,-.012),at(.593*s,.069-j*.039,-.048)],.011,5)
owner='Chest'
for s in [-1,1]:
 for j in range(3):
  pipe('edge',[(s*(.345+.025*j),1.23,.491),(s*(.429+.03*j),1.047,.469),(s*(.446+.027*j),.76,.486)],.012,6)
 for j in range(14):
  a=j*pi/7
  orb('chrome',(.626*s+.063*cos(a),.82+.067*sin(a),.427),(.011,.011,.01),n=6,h=4)
finish('volt')
def palette():
 for n,c in dict(stone='c49f95',stone2='e4bf9c',stone3='977885',gold='ffb944',enamel='283673',neon='38f7ff',glass='13bdeb',grass='9ab934',grass2='60802c',grass3='dfec54',dark='181330',rose='ff3164',chrome='bba6ce',white='fff1de').items():mat(n,c)
def poly(m,pts,z,d=.07):
 a=[vertex((x,y,z)) for x,y in pts];b0=[vertex((x,y,z-d)) for x,y in pts]
 face(m,*a);face(m,*b0[::-1])
 for i in range(len(a)):face(m,b0[i-1],b0[i],a[i],a[i-1])
def gem(cx,y,z,w,h):
 for i in range(8):
  a=i*pi/4;b1=a+pi/4
  p=vertex((cx+w*sin(a),y,z+w*cos(a)));q=vertex((cx+w*sin(b1),y,z+w*cos(b1)))
  face('neon' if i%3==0 else 'glass',p,q,vertex((cx,y+h*.54,z)))
  face('glass' if i%2 else 'neon',q,p,vertex((cx,y-h,z)))
reset();palette()
# horizontal arc shaped masonry
for main,cx,top,w,depth in [(True,-.54,0,9.21,2.65),(False,-5.98,3.52,1.82,1.03),(False,7.03,3.52,1.82,1.03)]:
 def edge(a,d=1):return cx+w*d*sin(a),depth*d*cos(a)
 def brick(m,a,b,y,h,d=1):
  def fn(u,v):
   t=u*4;f=t%1
   A=[a+(b-a)*f,b,b-(b-a)*f,a][int(t)%4]
   D=[1,1-.33*f,.67,.67+.33*f][int(t)%4]
   x,z=edge(A,d*D*(1-.006*abs(2*v-1)**8))
   return x,y-h+h*v,z
  grid(m,fn,8,3)
  for v in [0,1]:face(m,*[vertex(fn(i/8,v)) for i in (range(8) if v else reversed(range(8)))])
 n=60 if main else 18
 for j in range(n):
  a=j*tau/n
  brick('stone2' if j%3 else 'stone',a,a+tau/n-.002,top,.34)
  if main:
   brick('stone' if j%3 else 'stone3',a+.052,a+.052+tau/n-.001,-.36,.52,.973)
   for k in range(random.randint(1,3)):
    brick('stone3' if j%3 else 'stone',a,a+tau/n-.002,-.86-.45*k,r(.48,.94),.91-k*.079)
  else:brick('stone',a,a+tau/n-.005,top-.28,.42,.84)
 orb('stone2',(cx,top-.14,0),(w*.9,.143,depth*.93),1,64,10)
 for d,m,y,h in [(1.003,'gold',-.302,.087),(.97,'enamel',-.43,.21),(.97,'gold',-.63,.052)]:
  grid(m,lambda u,v:(edge(u*tau,d)[0],top+y-h*v,edge(u*tau,d)[1]),96,1)
 for d,m in [(.63,'gold'),(.53,'enamel'),(.46,'gold'),(.325,'gold')]:
  grid(m,lambda u,v:(edge(u*tau,d+v*(.068 if m=='enamel' else .014))[0],top+.012,edge(u*tau,d+v*(.068 if m=='enamel' else .014))[1]),96,1)
 for j in range(213 if main else 50):
  a=j*2.4;x,z=edge(a,.966)
  y=top+r(-.03,.054)
  orb(random.choice(['grass','grass2']),(x,y,z),(.43 if main else .224,.107,.256),.88,7,4)
  for k in range(16):
   X=x+r(-.18,.18);Z=z+r(-.13,.13)
   face(random.choice(['grass','grass2','grass3']),vertex((X-.028,y,Z)),vertex((X+.028,y,Z)),vertex((X+r(-.094,.094),y+r(.1,.23),Z+r(-.09,.09))))
  if main and j%4==0 and abs(x-cx)>3.95:
   for k in range(random.randint(4,18)):
    orb('grass2' if k%3 else 'grass',(x+.07*sin(k),y-k*.095,z+.242*cos(a)),(.158-.007*k,.145,.123),1,5,3)
 z=depth+.05;s=1 if main else .47
 for side in [-1,1]:
  for m,points,offset in [('gold',[(0,.34),(4.05,.34),(3.23,1.18),(.6,1.48)],0),('enamel',[(.45,.42),(3.86,.42),(3.17,1.08),(.61,1.31)],.04)]:
   poly(m,[(cx+side*s*x,top-y*s) for x,y in points],z+offset)
  if main:
   for m,pts,o in [('gold',[(4.32,.56),(6.13,.56),(5.39,1.33),(3.57,1.33)],0),('enamel',[(4.37,.64),(5.89,.64),(5.32,1.24),(3.84,1.24)],.061)]:
    poly(m,[(cx+side*X,-Y) for X,Y in pts],z-.23+o)
  for j in range(4):
   x=3.70-.5*j;y=.43+j*.207
   poly('gold',[(cx+side*s*X,top-Y*s) for X,Y in [(1.36-.18*j,y),(x,y),(x-.44,y+.164),(1.23-.18*j,y+.164)]],z+.089)
 cy=top-1.02*s
 orb('enamel',(cx,cy,z+.09),(.83*s,.83*s,.17),n=36)
 for rad in [.795,.565]:ring('gold',(cx,cy,z+.243),rad*s,.079*s)
 gem(cx,cy+.071*s,z+.38,.257*s,.55*s)
 gem(cx,cy-.97*s,z,.472*s,1.72*s)
 pipe('gold',[(cx+s*cos(a),cy-1.54*s+.25*s*cos(a),z+.68*s*sin(a)) for a in [i*tau/44 for i in range(44)]],.042*s,6,True)
finish('arena')
reset();palette();mat('ruby','e32c62')
# practice drone, porcelain hull, floating shock absorbers
orb('ruby',(0,0,0),(.975,.866,.798),.75,44,24)
orb('white',(0,.035,.09),(.949,.758,.811),.73,44,24)
orb('gold',(0,.026,.458),(.876,.563,.52),.71,36,20)
orb('dark',(0,.025,.524),(.842,.524,.5),.68,36,20)
for s in [-1,1]:
 orb('rose',(s*.317,.045,1.006),(.084,.19,.044),.69)
 orb('chrome',(s*.916,-.02,.02),(.18,.457,.394),.76)
 orb('ruby',(s*1.07,-.01,.03),(.119,.335,.29),.8)
 orb('ruby',(s*1.137,-.572,.18),(.272,.316,.32),.71)
 orb('gold',(s*1.137,-.549,.18),(.29,.065,.34),.8)
pipe('gold',[(0,.68,0),(.15,1.095,0)],.046)
orb('rose',(.15,1.11,0),(.13,.13,.13))
orb('dark',(0,-.833,0),(.452,.206,.414))
orb('neon',(0,-.976,0),(.314,.099,.295))
finish('drone')
