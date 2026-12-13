# Reuse exact VOLT body, skin weights and pivots for the battle roster.
from pathlib import Path
source=Path('art/build.py').read_text()
exec(source[:source.index("grid('suit',skull")])
body=source[source.index("reset()\nfor n,c"):source.index("grid('suit',skull")]
exec(source[source.index('def palette'):source.index('reset();palette()')])
for name,suit,hair,accent,light in [
 ('fury','ad164e','ec236b','ff90ab','ff5785'),
 ('aero','ebe3d9','fff6e2','ffba30','ff233e'),
 ('ion','635f79','aca8bd','5ceaff','aaffff'),
 ('blaze','302337','392131','ff9235','ffda41')]:
 furyBody=body[:body.index('def heart')]+"""
mat('blush','ff99ad')
grid('blush',lambda u,v:(torso(u,v)[0]*1.03,torso(u,v)[1],torso(u,v)[2]*1.05),48,16)
for i,(x,y) in enumerate([(-.31,1.19),(-.08,1.14),(.18,1.21)]):
 pipe('lip',[(x,y,.635),(x-.105,y-.194,.635),(x+.053,y-.131,.635),(x-.036,y-.361,.635)],.021,7)
"""+body[body.index("joint('Mantle'"):]
 exec(body[:body.index("def heart")]+body[body.index("joint('Mantle'"):] if name!='fury'  else furyBody.replace("grid('cape',cloak,32,18,False,lambda v:{'Hem':1-v,'Mantle':v})","").replace("pipe('edge',[cloak(i/32,0) for i in range(33)],.018)","").replace("(.259,.25,.221)","(.284,.265,.224)"))
 for key,tone in [('suit',suit),('shell',hair),('trim',accent),('neon',light),('skin','f38098'),('cape',hair),('gold',accent),('iris','83223b')]:
  if key in mats:
   m=mats[key];m.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(tone))+(1,);m.node_tree.nodes.get('Principled BSDF').inputs[0].default_value=m.diffuse_color
  else:mat(key,tone)
 fury=name=='fury'
 grid('shell',skull,56,30)
 if fury:
  orb('skin',(0,2.487,.515),(1.198,1.038,.743),.65,44,30)
  mat('candy','ff6796');mat('berry','c71c59')
  joint('Crown',(0,3.1,0),'Head')
  # Curl clumps, tapered tufts and a broken flyaway silhouette.
  for i in range(152):
   u=(i*.61803)%1;v=r(.32,.88)
   if v<.635 and abs(u-.5)>.335:continue
   p=V(skull(u,v,-.107))
   orb('shell',p,(.138,.143,.129),n=8,h=5)
  for i in range(6650):
   u=r(0,1);v=r(.28,.985)
   if v<.63+.018*sin(37*u) and abs(u-.5)>.33:continue
   p=V(skull(u,v,-.048));a=V((cos(tau*u),0,-sin(tau*u)))*.015
   tip=V(skull(u,v,r(.122,.34)))+V((.11*sin(9*u)+.064,.106+.045*sin(i),-.17))
   mid=(p+tip)*.5+V((.043*sin(i),.013,.036*cos(i)))
   tone=random.choice(['candy','shell','shell','berry'])
   blend={'Head':.62,'Crown':.38}
   l=vertex(mid-a*.76,blend);q=vertex(mid+a*.76,blend)
   face(tone,vertex(p-a,{'Head':1}),vertex(p+a,{'Head':1}),q,l);face(tone,l,q,vertex(tip))
  for s in [-1,1]:
   owner='Head'
   orb('skin',(s*1.159,2.17,.66),(.216,.222,.135))
   orb('berry',(s*1.235,2.173,.755),(.108,.151,.066),n=16,h=10)
   joint('Brow'+('L' if s<0 else 'R'),(s*.134,2.423,1.283),'Head')
   pipe('skin',[(s*(.038+.86*i/18),2.369+.451*sin(i/18*1.91),1.364-.34*(i/18)**2) for i in range(19)],lambda v:.045+.102*sin(v*pi+.1),12)
   pipe('skin',[(s*(.068+.072*i/7),2.398+.281*i/7,1.322-.061*i/7) for i in range(8)],lambda v:.061*(1-v)+.002,8)
 else:
  grid('suit',lambda u,v:skull(u,.313+v*.188+.036*abs(sin(tau*u)),.025),56,10)
  grid('trim',lambda u,v:skull(u,.497+.036*abs(sin(tau*u))+.009*v,.027),56,2)
  for s in [-1,1]:
   orb('gold',(s*1.36,2.44,0),(.149,.364,.324),.72)
   orb('neon',(s*1.482,2.44,0),(.05,.211,.182))
   if name=='aero':
    for j in range(3):
     pipe('shell',[(s*1.39,2.63,0),(s*(1.78-.084*j),3.25-.25*j,-.24)],lambda v:.148*(1-v)+.004)
   if name=='blaze':
    for j in range(7):
     pipe('trim',[(s*(1.22-j*.08),2.97+j*.074,0),(s*(1.51-j*.1),3.65+j*.069,-.49)],lambda v:.172*(1-v)+.002)
 # Each silhouette has its own secondary rig.
 if name=='aero':
  mat('pearl','fff9ee');mat('gilt','ffa21a')
  for k,s in [('L',-1),('R',1)]:
   joint('Wing'+k,(s*.43,1.26,-.32),'Chest')
   for j in range(8):
    def feather(u,v):
     width=(.164-.006*j)*sin(v*pi)**.62
     return s*(.46+(1.87-.081*j)*v+.17*sin(v*pi)+width*cos(tau*u)),1.2+(.95-j*.229)*v+.23*v*v+width*sin(tau*u),-.48-.39*v+.111*sin(u*tau)*sin(pi*v)+j*.012
    grid('pearl' if j%2==0 else 'shell',feather,12,13)
    pipe('gilt',[feather(.18,i/12) for i in range(1,13)],lambda u:.019*(1-u)+.005,6)
   owner='Head'
   for j in range(3):
    pipe('gilt',[(s*(1.26+j*.026),2.53+j*.17,.23),(s*(1.55-j*.03),2.83+j*.18,.13),(s*(1.63-j*.14),3.07+j*.19,-.03)],lambda u:.087*(1-u)+.007)
  pipe('gold',[(.94*cos(i*tau/48),4.01+.08*cos(i*tau/48),.69*sin(i*tau/48)) for i in range(48)],.053,10,True)
  pipe('pearl',[(.94*cos(i*tau/48),4.04+.08*cos(i*tau/48),.69*sin(i*tau/48)) for i in range(48)],.025,8,True)
 elif name=='ion':
  mat('frost','9af8ff');mat('indigo','382b82')
  owner='Head'
  for s in [-1,1]:
   for j in range(3):
    orb('indigo',(s*1.34,2.34+j*.11,.272),(.163,.056,.116),.56,12,6)
    orb('frost',(s*1.414,2.34+j*.11,.344),(.094,.023,.067),.65,10,5)
   for j in range(4):
    u=s*(.09+j*.045)
    pipe('trim',[skull(u+.018*sin(v*pi)*s,.556+v*.278,.017) for v in [i/12 for i in range(13)]],lambda v:.012+.012*(1-v),6)
   for j in range(3):
    x=s*(.99+.122*j)
    pipe('frost',[(x,3.18-j*.11,.18),(x+s*.09,3.64-j*.17,.04),(x+s*.23,3.94-j*.21,-.02)],lambda v:.165*(1-v)+.003,5)
  for j in range(6):
   a=j*pi/3
   pipe('neon',[(0,2.994,1.071),(.18*sin(a),2.994+.18*cos(a),1.07-.045*cos(a))],.019)
 elif name=='blaze':
  mat('coal','231726');mat('magma','ff5623')
  owner='Head'
  for s in [-1,1]:
   for j in range(4):
    def fissure(i):
     v=i/10
     return skull(s*(.081+.046*j+.015*sin(i*1.63+j)),.547+v*(.278+.072*sin(8*j)),.023)
    pipe('magma',[fissure(i) for i in range(11)],lambda u:.025*(1-u)+.006,6)
    pipe('trim',[fissure(i) for i in range(8)],.009,4)
   for j in range(6):
    orb('coal',(s*(1.19-j*.104),3.13+j*.108,0),(.198,.18,.289),.65,10,6)
   owner='Hand'+('R' if s>0 else 'L')
   for j in range(3):
    orb('magma',(s*1.159,1.10+.089*j,.811),(.071,.026,.066),.59,10,5)
   owner='Head'
 if not fury:
  # Individually bevelled chest plates replace the shared heart motif.
  owner='Chest'
  orb('sole',(0,1,.574),(.349,.322,.083),.73)
  ring('gold',(0,1,.642),.286,.03)
  if name=='aero':
   for s in [-1,1]:
    for j in range(3):pipe('gold',[(s*.031,1.04-.069*j,.683),(s*(.247-j*.04),1.18-.093*j,.671)],.029,6)
  if name=='ion':
   for j in range(6):
    a=j*pi/3;pipe('neon',[(0,1,.684),(.23*sin(a),1+.23*cos(a),.682)],.029,6)
  if name=='blaze':
   pipe('magma',[(.09,1.23,.684),(-.093,1.009,.684),(.087,1.009,.684),(-.09,.79,.683)],.054)
  for s in [-1,1]:
   for j in range(3):
    pipe('trim',[(s*(.36+.04*j),1.21,.513),(s*(.45+.04*j),.95,.48),(s*(.42+.04*j),.8,.5)],.014,6)
 else:
  owner='Chest'
  for j in range(42):
   a=j*tau/42
   orb('berry' if j%2 else 'suit',(.747*sin(a),1.375-.08*cos(a),.535*cos(a)),(.076,.101,.069),.8,8,6)
  owner='Head'
  for s in [-1,1]:
   for j in range(3):orb('candy',(s*(.87+j*.054),2.019+.033*sin(j*2),1.071-j*.041),(.026,.022,.017),n=8,h=4)
 joint('Mouth',(0,1.737,.858),'Head')
 pipe('lip',[(x,1.875-2*x*x,(1.206 if fury else 1.022)-1.15*x*x) for x in [i*.021 for i in range(-10,11)]],lambda t:.007+.035*sin(pi*t))
 for s,k in [(-1,'L'),(1,'R')]:
  owner='Head'
  z=1.225 if fury else 1.064
  x=s*.52
  joint('Eye'+k,(x,2.298,z),'Head')
  if fury:
   ring('suit',(x,2.298,z),.406,.045,s*.22)
   orb('white',(x,2.298,z),(.4,.4,.23),1,26,16,s*.22)
   joint('Look'+k,(x,2.298,z+.22),'Eye'+k)
   for m,w,d in [('iris',.228,.209),('pupil',.155,.252)]:
    orb(m,(x-s*.114,2.352,z+d),(w,w,.071),n=20,h=12)
   orb('glint',(x-s*.092-.05,2.455,z+.321),(.043,.043,.014),n=10,h=6)
  else:
   joint('Look'+k,(x,2.298,z),'Eye'+k)
   for m,w,d in [('sole',.46,.0),('trim',.397,.063),('neon',.351,.097)]:
    def lens(u,v):
     a=u*tau;t=(v-.5)*3.14;X=w*sp(sin(a)*cos(t),.82)
     return x+X,2.301+s*.29*X+w*.59*sp(sin(t),.8),z+d+.15*cos(a)*cos(t)-s*.28*X
    grid(m,lens,40,20)
   orb('glint',(x-s*.107,2.353,z+.255),(.091,.039,.018),n=14,h=8)
  joint('Lid'+k,(x,2.55,z+.23),'Head')
  pipe('lip' if fury else 'trim',[(x+t,(2.677-.96*t*t if fury else 2.568+s*.28*t-.5*t*t),z+.24-s*.27*t-.41*t*t) for t in [i*.022 for i in range(-15,16)]],lambda u:.004+.025*sin(u*pi))
  if not fury:
   joint('Brow'+k,(x,2.61,z+.1),'Head')
   pipe('sole',[(x+t,2.637+s*.25*t-.49*t*t,z+.129-s*.31*t-.34*t*t) for t in [i*.023 for i in range(-15,16)]],lambda u:.005+.028*sin(u*pi))
  else:
   owner='Look'+k
   for j in range(22):
    a=tau*j/22
    pipe('candy',[(x-s*.114+rr*cos(a),2.352+rr*sin(a),z+.263) for rr in (.168,.196)],.005,4)
 finish(name)
reset();palette()
def band(m,r1,r2,y1,y2):
 grid(m,lambda u,v:((r1+(r2-r1)*v)*sin(u*tau),y1+(y2-y1)*v,(r1+(r2-r1)*v)*cos(u*tau)),88,1)
for m,r1,r2,y1,y2 in [('stone2',.001,1.45,0,0),('gold',1.45,1.55,0,-.06),('neon',1.55,1.62,-.06,-.06),('gold',1.62,1.71,-.06,-.082),('enamel',1.71,2.35,-.082,-.085),('gold',2.35,2.41,-.085,-.09),('stone2',2.41,2.74,-.09,-.11),('stone',2.74,2.75,-.11,-.33),('gold',2.75,2.67,-.33,-.39),('enamel',2.67,2.57,-.39,-.95)]:
 band(m,r1,r2,y1,y2)
for j in range(24):
 a=j*tau/24
 pipe('gold',[(d*sin(a),-.08,d*cos(a)) for d in (1.71,2.41)],.014)
 orb('gold',(2.1*sin(a+.13),-.073,2.1*cos(a+.13)),(.053,.018,.053),n=8,h=4)
 pipe('gold',[(2.745*sin(a),-.1,2.745*cos(a)),(2.65*sin(a),-.96,2.65*cos(a))],.044)
 if j%3==1:
  for i in range(32):
   t=a+r(-.081,.081);D=2.68+r(-.1,.091)
   orb('grass' if i%2 else 'grass2',(D*sin(t),-.13-r(0,.031*i),D*cos(t)),(.11,.118,.1),n=7,h=4)
ring('gold',(0,-.55,2.71),.337,.042)
gem(0,-.5,2.79,.18,.36)
finish('podium')
