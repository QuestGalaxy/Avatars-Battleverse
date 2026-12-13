"""Modular gardens, aqueducts, sentries and breakaway guardian armour."""
from pathlib import Path
exec(Path('art/heartworld.py').read_text().split('bank=[]')[0])
random.seed(74)
from random import uniform as u, choice
reset(0)
for label,h in [('stoneIvory','e7cfad'),('stoneBlue','364484'),('grassLight','c2e548'),('grassShade','1c674f'),('bark','573447'),('leaf','eb5580'),('leafLight','ff9eac'),('neonPool','3acffa'),('slate','686089')]:
 m=b.data.materials.new(label);m.use_nodes=True;m.node_tree.nodes.get("Principled BSDF").inputs[0].default_value=tuple((int(h[k:k+2],16)/255)**2.2 for k in (0,2,4))+(1,);mats.append(m)
def block(m,x,y,z,a,b,c,angle=0):
 return piece(o,m,(x,y,z),(a,b,c),'slab',angle)
def gem(m,x,y,z,a,b,c):
 return piece(o,m,(x,y,z),(a,b,c),'rock')
def branch(m,a,d,r):
 v=Vector(d)-Vector(a)
 ob=piece(o,m,(Vector(a)+Vector(d))/2,(r,r,v.length/2),'disk',0,7)
 ob.rotation_euler=v.to_track_quat('Z','Y').to_euler()
def blades(points,palette):
 verts=[];faces=[]
 for x,y,z,r,h,lean in points:
  a=u(-pi,pi);dx=r*cos(a);dy=r*sin(a);n=len(verts)
  verts.extend([(x-dx,y-dy,z),(x+dx,y+dy,z),(x+lean,y-r,z+h)])
  faces.append((n,n+1,n+2))
 mesh=b.data.meshes.new("Leaves");mesh.from_pydata(verts,[],faces)
 obj=b.data.objects.new("Leaves",mesh);b.context.collection.objects.link(obj);obj.parent=o
 for i in palette:mesh.materials.append(mats[i])
 for f in mesh.polygons:f.material_index=random.randrange(len(palette))
def foliage(x,y,z,size,petal=False):
 leaves=[]
 for j in range(10):
  dx,dy=u(-1,1)*size,u(-.65,.65)*size
  cz=z+u(-.2,.4)*size
  gem(choice([13,13,14] if petal else [5,10,11]),x+dx,y+dy,cz,.63*size,.58*size,.5*size)
  for i in range(89):
   a=u(-pi,pi);h=u(-.88,1);r=(1-h*h)**.5*size
   leaves.append((x+dx+.59*r*cos(a),y+dy+.56*r*sin(a),cz+.48*h*size,.085*size,u(.07,.22)*size,.15*cos(a)*size))
 blades(leaves,[13,14] if petal else [5,10,11])
def tree(x,y,z,s,petal):
 for a,d,r in [((0,0,0),(.27,0,2),.33),((.27,0,1.6),(-.19,0,3.5),.24),((-.19,0,3.4),(.5,0,4.6),.14)]:
  branch(12,Vector((x,y,z))+Vector(a)*s,Vector((x,y,z))+Vector(d)*s,r*s)
 for k in [-1,1]:
  branch(12,(x,y,z+2*s),(x+k*1.72*s,y,z+(3.5+k*.42)*s),.15*s)
  foliage(x+k*1.6*s,y,z+(3.53+k*.42)*s,1.12*s,petal)
 foliage(x+.36*s,y,z+4.92*s,1.43*s,petal)
def column(x,y,z,h):
 piece(o,8,(x,y,z+h/2),(.54,.54,h/2),'disk',0,12)
 for r,t,m in [(.84,.18,8),(.68,.45,1),(.76,h-.18,1),(.89,h,8)]:
  piece(o,m,(x,y,z+t),(r,r,.13),'disk')
 for k in [-.32,0,.32]:block(16,x+k,y-.47,z+h*.5,.035,.032,h*.38)
def arch(y,r,h):
 for k in [-1,1]:column(k*r,y,0,h)
 for j in range(17):
  a=j*pi/16
  block(1 if j==8 else 8,r*cos(a),y,h+r*sin(a),.56,.68,r*.102,-a)
  block(1,(r-.41)*cos(a),y-.67,h+(r-.41)*sin(a),.057,.062,r*.103,-a)
for i in range(3):
 o=group(['Grove','Cloister','Spire'][i])
 if i==0:
  tree(-2.9,0,0,1.21,True);tree(2.71,.58,0,.77,False)
  for k in range(3):column(k*1.65-2,1.46,0,u(1.8,3.6))
 elif i==1:
  arch(0,3,5.6)
  for k in [-1,1]:
   column(k*4.5,.84,0,4.4)
   foliage(k*3.38,0,5.82,.86)
   block(9,k*3.03,-.62,3.94,.57,.08,1.38)
   block(1,k*3.03,-.72,3.95,.34,.076,.34,.78)
  piece(o,2,(0,0,6.45),(.98,)*3,'ring')
  gem(15,0,0,6.45,.34,.31,.64)
 else:
  for j in range(5):
   x=(j-2)*1.88;h=9-abs(x)*1.43
   column(x,0,0,h)
   piece(o,9,(x,0,h+1),(.9,.9,1.6),'spire',0,8)
   gem(1,x,0,h+2.45,.2,.2,.4)
  foliage(3,0,3,1.2,True)
 merge(o)
for i in range(3):
 o=group('Garden'+str(i))
 for j in range(10):
  x=j-4.5
  block(8,x,0,-.3,.494,1.68,.3)
  block(16 if j%3 else 8,x,.13,-.76,.5,1.42,.23)
  block(1,x,-1.62,-.46,.5,.12,.05)
  gem(16,x,.13,-1.18,.68,1.41,u(.6,1.42))
 for k in [-1,1]:
  block(9,k*2,-1.64,-.82,1.89,.12,.24,-k*.115)
  block(1,k*2,-1.73,-1.04,1.89,.1,.055,-k*.115)
  for j in range(3):block(1,k*(1.38+j*.39),-1.8,-.92,.07,.09,.24,k*.61)
 piece(o,1,(0,-1.73,-.92),(.69,)*3,'ring')
 gem(15,0,-1.8,-.95,.41,.25,.65)
 blades([(u(-4.96,4.96),choice([-1,1])*u(1.26,1.7),-.03,u(.02,.068),u(.07,.23),u(-.1,.1)) for _ in range(1080)],[5,10,11])
 for j in range(47):
  x=u(-4.96,4.96);y=choice([-1.57,1.41]);z=u(-.12,0)
  gem(choice([5,10,11]),x,y,z,u(.22,.5),.28,.13)
  if j%2:gem(choice([6,13,14]),x,y-.02,z+.15,.069,.067,.066)
 for j in range(7):
  x=u(-4.8,4.8)
  for k in range(random.randint(2,8)):gem(11 if k%3 else 5,x+.08*sin(k),-1.75,-k*.24,.135,.15,.27)
 merge(o)
o=group('Span')
for j in range(14):
 x=j*.72-4.68
 block(12 if j%2 else 16,x,0,-.14,.345,1.52,.15)
 for k in [-1,1]:block(1,x,1.3*k,-.16,.075,.09,.19)
for k in [-1,1]:
 for a in [-4.6,-2,2,4.6]:block(12,a,1.38*k,.34,.12,.14,.68)
 branch(1,(-5,k*1.38,-.29),(5,k*1.38,-.29),.084)
merge(o)
o=group('Falls')
for j in range(13):
 x=u(-1.54,1.54)
 block(15 if j%4 else 6,x,u(-.33,.33),-4.6,.11,.1,u(4.3,4.9))
merge(o)
for i in range(6):
 o=group('Enemy'+str(i))
 col=[9,13,16,2,3,9][i];eye=[2,6,1,14,7,15][i]
 if i in [0,3]:
  for j in range(2):piece(o,eye if j else 1,(0,0,0),(.88+j*.23,)*3,'ring')
  gem(col,0,0,0,.66,.57,.7)
  gem(eye,0,-.58,0,.38,.19,.38)
  for j in range(3+i):
   a=j*pi*2/(3+i)
   gem(1,1.04*cos(a),0,1.04*sin(a),.2,.22,.24)
 else:
  gem(col,0,0,.03,1,.82,.91)
  block(3,0,-.58,.16,.92,.31,.41)
  for k in [-1,1]:
   block(eye,k*.41,-.91,.16,.25,.08,.108,-k*.26)
   if i==1:
    for n in range(4):piece(o,13 if n%2 else 14,(k*1.11,0,.73-n*.26),(.27,.15,1.16),'spire',k*(.65+.38*n),6)
   else:
    block(1,k*.46,0,-.72,.32,.37,.27)
    block(col,k*.54,-.13,-1.04,.48,.59,.35)
    gem(col,k*1.09,0,.09,.53,.65,.72)
    block(1,k*1.22,-.08,-.36,.48,.52,.16)
    block(col,k*1.18,-.18,-.72,.46,.55,.39)
    if i==2:foliage(k*.8,0,.81,.34)
    if i==4:block(1,k*1.22,-.64,0,.55,.18,.9,k*.14)
    if i==5:
     for n in range(4):piece(o,1 if n%2 else 2,(k*(.46+n*.29),0,.85),(.27,.22,.87),'spire',k*(.2+.25*n),5)
  gem(eye,0,-.8,-.44,.28,.23,.26)
 merge(o)
for k in [-1,1]:
 o=group('Plate'+str(k))
 block(16,k*1.6,-.04,0,.92,.83,.75,k*.15)
 column(k*1.4,.02,.57,1.14)
 tree(k*2,.1,.52,.41,False)
 foliage(k*1.45,-.51,.59,.49)
 for n in range(5):gem(5,k*(1.08+.16*n),-.86,.64-n*.13,.23,.18,.33)
 merge(o)
o=group("Diadem")
for j in range(5):
 x=(j-2)*.47
 block(8,x,.14,.9,.21,.25,.36+.13*cos(x*5))
 block(1,x,.15,1.27+.13*cos(x*5),.21,.26,.05)
foliage(.14,.17,1.47,.64);tree(-.74,0,1.34,.28,True);merge(o)
save('skyfall')
