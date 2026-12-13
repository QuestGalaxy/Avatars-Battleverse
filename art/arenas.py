from pathlib import Path
import json
src=Path('art/build.py').read_text()
exec(src[:src.index("reset()\nfor n,c")])
exec(src[src.index('def palette'):src.index('reset();palette()')])
# Coordinates are exported to the simulation as center, top, half span.
plans=[
[[-6.1,3.46,1.72],[5.3,3.46,1.72],[0,5.94,1.36]],
[[-6.54,2.46,2.04],[0,4.29,2.3],[6.34,2.46,2.04]],
[[-5.53,3.23,2.69],[4.6,4.11,2.18]],
[[-6.98,3.24,1.56],[-2.22,3.24,2.97],[3.42,3.24,2.66],[7.68,3.24,1.48]],
[[-6.02,4.56,1.76],[0,2.6,1.86],[6.1,4.56,1.76]]]
Path('src/platformData.ts').write_text('// Blender export: art/arenas.py\nexport const layouts='+json.dumps(plans)+';\n')
def part(name,x,y):
 mesh=b.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 ob=b.data.objects.new(name,mesh);b.context.collection.objects.link(ob);ob.location=xyz((x,y,0))
 for m in mats.values():mesh.materials.append(m)
 for f,i in zip(mesh.polygons,ids):f.material_index=i;f.use_smooth=list(mats)[i] in ('chrome','gold','grass','steel')
 for a in [verts,faces,ids,weights]:a.clear()
def slab(m,w,t,h,z,cut=0):
 poly(m,[(-w,t),(w,t),(w-cut,t-h),(-w+cut,t-h)],z,z*2)
def bolt(x,y,z,w):
 poly('neon',[(x+u*w,y+v*w) for u,v in [(.25,1),(-.62,-.1),(-.09,-.1),(-.33,-1),(.63,.14),(.08,.14)]],z)
def gear(x,y,z,sz):
 for f,m in [(1,'gold'),(.72,'dark'),(.49,'chrome'),(.23,'neon')]:ring(m,(x,y,z),sz*f,sz*.105,0,24)
 for i in range(12):
  t=tau*i/12
  poly('steel',[(x+sz*u*cos(t+v),y+sz*u*sin(t+v)) for u,v in [(.8,-.13),(1.24,-.09),(1.24,.09),(.8,.13)]],z,.24)
  if i%3==0:pipe('gold',[(x,y,z-.03),(x+sz*cos(t),y+sz*sin(t),z-.03)],sz*.084,5)
exec(Path("art/districts.py").read_text())
for id,(name,base,top,trim,light,fill) in enumerate([
 ('sanctuary','624993','fff3ba','f8a943','8fffff','2955b1'),
 ('factory','34263c','c28057','ffae34','ff4d47','a83249'),
 ('magma','241a33','853e39','b23419','ffbd25','ff3308'),
 ('frozen','214383','c5f6ff','94b6fe','b5ffff','55bfff'),
 ('citadel','16275c','6988cb','ffd670','68ffff','325bfc')]):
 if os.getenv('ONLY_ARENA') and name not in os.getenv('ONLY_ARENA').split(','):continue
 if id:random.seed(77+id)
 reset();palette()
 for k,c in [('base',base),('cap',top),('steel',trim),('core',fill)]:mat(k,c)
 m=mats['neon'];m.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(light))+(1,)
 m.node_tree.nodes.get("Principled BSDF").inputs[0].default_value=m.diffuse_color
 for j,(x,y,w) in enumerate([[-.54,0,9.21]]+plans[id]):
  d=2.42 if not j else 1.19;s=1.21 if not j else .66
  slab('cap',w,0,.15*s,d);slab('steel',w-.04,-.15*s,.17*s,d-.02,.12)
  slab('base',w-.12,-.32*s,.93*s,d-.13,w*.14)
  slab('core',w*.86,-1.25*s,.14*s,d-.26,w*.11)
  for h in [.09,.32,1.21]:
   q=w*(.83 if h>1 else .96)
   pipe('neon',[(-q,-h*s,d+.01),(q,-h*s,d+.01)],.025*s,6)
  for side in [-1,1]:
   count=12 if not j else 4
   for n in range(count):
    u=side*(n+.5)*w/count
    pipe('steel',[(u,.014,-d),(u,.014,d)],.014,4)
    if not j:orb('chrome',(u,-.24,d+.01),(.046,.046,.04),n=8,h=5)
    if id==0:
     for k in range(17):
      a=u+r(-.31,.31);v=r(.03,.18)
      face('grass' if k%3 else 'grass2',vertex((a-.047,0,d)),vertex((a+.047,0,d)),vertex((a+.06,v,d-.05)))
     if n%2==1:
      for k in range(8):
       orb('grass2' if k%2 else 'grass',(u+.038*sin(k),-k*.135*s,d+.09),(.09,.165,.063),n=7,h=4)
    if id in (2,3):
     for k in range(1 if id==3 else 3):
      a=u+r(-.32,.32);size=r(.71,2.39)*s*(1-.48*n/count)
      if id==3:gem(a,-.7*s,d-.01,.26*s,size*.78)
      else:
       poly('base' if k else 'cap',[(a-.27,-.34*s),(a+.31,-.34*s),(a+.15,-size),(a-.22,-.84*size)],d+.01*k,.85)
       if k%2:pipe('core',[(a,-.31*s,d+.12),(a-.13,-.66*s,d+.14),(a+.14,-.83*s,d+.11),(a-.09,-size,d+.1)],.032,6)
    if id==1:
     poly('gold' if n%2 else 'dark',[(u+side*xx*s,-yy*s) for xx,yy in [(-.27,.39),(.24,.39),(-.08,.98),(-.57,.98)]],d+.02)
    if id==4:
     pipe('steel',[(u,-.32*s,d),(u-side*.24*s,-1.23*s,d)],.066*s,6)
     if n%3==0:gem(u,-.94*s,d+.11,.15*s,.94*s)
   if id==1:
    for n in range(3 if not j else 1):
     gear(side*w*(.72-n*.19),-1.26*s,d+.22,(.59-.11*n)*s)
    for a in range(3):pipe('chrome' if a!=1 else 'neon',[(side*w*.83,-.74*s,d+.1),(side*w*.69,-1.78*s-a*.1,0),(side*w*.24,-1.81*s-a*.1,0)],.063*s,7)
   if id in (0,4):
    for a in range(5):
     u=w*(.12+.041*a)
     poly('gold' if a%2==0 else 'steel',[(side*xx,yy*s) for xx,yy in [(u,-.42),(u+w*.23,-.42),(u+w*.13,-.66-a*.105),(u-w*.045,-.93-a*.093)]],d+.04+a*.021)
  if not j:
   for side in [-1,1]:
    if id==0:
     for n in range(8):
      u=side*(1.2+.93*n)
      poly('base' if n%2 else 'steel',[(u-.64,-1.27),(u+.64,-1.27),(u+.33,-1.87+.06*n),(u-.16,-2.4+.125*n)],.77,1.2)
    if id==1:
     for n in range(3):
      u=side*(4.7+n*1.27)
      for m,ty,h,wid in [('dark',-1.36,.61,.52),('gold',-1.92,.12,.51),('neon',-2.04,.08,.42)]:
       poly(m,[(u-wid,ty),(u+wid,ty),(u+wid*.86,ty-h),(u-wid*.86,ty-h)],1.27,1.81)
    if id==4:
     for n in range(4):
      u=side*(2.1+.82*n)
      poly('steel',[(u,-1.38),(u+side*.92,-1.38),(u-side*.25,-2.67+.29*n)],1,1)
   if id in (0,4):
    gem(0,-1.32,1.99,.46,2.36)
    ring('gold',(0,-2.23,1.88),1.06,.067,pi*.44)
  if not j:
   ring('gold' if id!=3 else 'chrome',(0,-.95*s,d+.31),.87*s,.086*s)
   ring('neon',(0,-.95*s,d+.32),.68*s,.033*s)
   orb('base',(0,-.95*s,d+.2),(.77*s,.77*s,.094),n=32,h=12)
   if id==4:bolt(0,-.96*s,d+.48,.61*s)
   elif id==1:gear(0,-.96*s,d+.48,.5*s)
   else:gem(0,-.89*s,d+.51,.43*s,1.09*s)
  else:
   # Keep floating islands visually distinct from the main deck.
   if id==0:
    for k in range(5):block('cap',(k-2)*w*.32,-.57,w*.30,.41,d+.08,.38,.055)
    arch('gold',0,-.57,d+.15,.42,.12,pi,tau,9)
    gem(0,-.55,d+.2,.16,.61)
   elif id==1:
    for k in [-1,0,1]:block('neon',k*.24,-.43,.1,.33,d+.24)
   elif id==2:shard('core',0,-1.46,.33,1.24,d+.25)
   elif id==3:gem(0,-.53,d+.19,.31,1.22)
   else:bolt(0,-.6,d+.22,.49)
  if not j:
   for k in range(3):pipe('steel' if k!=1 else 'neon',[(w*(.84+.043*k)*cos(tau*l/96),.023,(d-.17*k)*sin(tau*l/96)) for l in range(96)],.02,6,True)
  # Paired enamel panels with bevels below the walkable rim.
  for sign in (-1,1):
   for a0,a1 in ((.32,.58),(.61,.84)):
    for m,inset,z in [('steel',0,.04),('core',.025,.065)]:
     poly(m,[(sign*w*u,-s*v) for u,v in [(a0+inset,.48+inset),(a1-inset,.48+inset),(a1-.066-inset,1.04-inset),(a0+.045+inset,1.04-inset)]],d+z,.042)
   pipe('neon',[(sign*w*.38,-s*.64,d+.088),(sign*w*.52,-s*.64,d+.088)],.022,5)
  part('Deck'  if not j else 'Lift'+str(j-1),x,y)
 mat('cascade',['66eaff','ff7637','ff530f','69ebff','52baff'][id])
 if id==0:exec(Path('art/temple.py').read_text())
 else:
  random.seed(113+id)
  buttress();vista();relic();crown()
  exec(Path('art/realms.py').read_text())
 exec(Path('art/bake.py').read_text())
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(Path.cwd()/'art'/(name+'.blend')))
 b.ops.export_scene.gltf(filepath=str(Path.cwd()/'public'/(name+'.glb')),export_animations=False,export_texcoords=False,export_vertex_color='ACTIVE')
