from pathlib import Path
src=Path('art/build.py').read_text()
exec(src[:src.index("reset()\nfor n,c")])
exec(src[src.index('def palette'):src.index('reset();palette()')])
for name,base,trim,glow,core in [
 ('tokyo','272856','6477ce','ff57cc','21faff'),
 ('inferno','442536','8b4537','ff6620','ffdf52'),
 ('crystal','577ece','b0dfff','77fdff','edb3ff')]:
 reset()
 for key,c in zip(['base','chrome','neon','glass','dark'],[base,trim,glow,core,'161735']):mat(key,c)
 for cx,y,w,d in [(-.54,0,9.21,2.65),(-5.98,3.52,1.82,1.03),(7.03,3.52,1.82,1.03)]:
  s=1 if w>3 else .42
  def slab(m,a,b,h,t,dep=0):
   z=d+dep
   poly(m,[(cx-a,y-s*h),(cx+a,y-s*h),(cx+b,y-s*(h+t)),(cx-b,y-s*(h+t))],z,z*2)
  slab('chrome',w,w-.13,0,.17)
  slab('neon',w-.12,w-.18,.17,.09)
  slab('base',w-.18,w*.77,.26,1.04)
  slab('dark',w*.78,w*.63,1.29,.25)
  if name=='tokyo':
   for side in [-1,1]:
    for i in range(9 if s==1 else 4):
     x=(1.57+.73*i)*s
     for k,m in enumerate(['chrome','glass' if i%3 else 'neon']):
      poly(m,[(cx+side*(x+u*s),y-v*s) for u,v in [(.33,.38),(.34+.53-k*.25,.38),(.54-k*.25,1.17),(0,1.17)]],d+.02+.05*k)
    for j in range(3):
     x=cx+side*s*(1.12+j*.81)
     orb('dark',(x,y-1.58*s,0),(.37*s,.36*s,.71),.33)
     orb('glass',(x,y-1.91*s,0),(.32*s,.081*s,.65),.31)
  else:
   for i in range(43 if s==1 else 15):
    t=2*i/(42 if s==1 else 14)-1
    x=cx+t*w*.87
    h=s*(.9+r(.5,2.14)*(1-abs(t)**2))
    z=d+r(.03,.11)
    if name=='crystal':
     gem(x,y-s*.96,z,.34*s,h-.94*s)
    else:
     poly('base' if i%4 else 'chrome',[(x-.39*s,y-.34*s),(x+.36*s,y-.31*s),(x+.27*s,y-h*.73),(x-.14*s,y-h)],z,.89)
     if i%2:pipe('neon',[(x,y-.26*s,z+.16),(x-.15*s,y-.61*s,z+.16),(x+.04*s,y-.98*s,z+.16),(x-.13*s,y-h,z+.16)],.03*s)
  for j in range(2):
   ring('chrome' if j==0 else 'neon',(cx,y-s,d+.45),(.88-.19*j)*s,.067*s)
  gem(cx,y-.89*s,d+.5,.45*s,.69*s)
  for i in range(3):
   pipe('glass' if i==1 else 'neon',[(cx+(w-.2)*cos(a),y+.018,(d-.17-.12*i)*sin(a)) for a in [j*tau/80 for j in range(80)]],.014,5,True)
 finish(name)
