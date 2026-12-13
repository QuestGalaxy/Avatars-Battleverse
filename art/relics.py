from pathlib import Path
src=Path('art/build.py').read_text()
exec(src[:src.index("reset()\nfor n,c")])
def loop(j,n=72):return [j(tau*i/n) for i in range(n)]
def hoop(p,x,y,z,rad,w):
 pipe(p,loop(lambda t:(x+rad*cos(t),y,z+rad*sin(t))),w,6,True)
for id,(name,a,c) in enumerate([('nova','0bc8ff','bfffff'),('rage','f12668','ffcf83'),('heaven','ffb636','fffadc'),('zero','55cffa','b1ffff'),('sun','ff4916','fff158')]):
 reset();mat('neon',c);mat('glass',a);mat('gold','ffbf42');mat('shadow','45204c')
 if not id:
  for d,z,m,w in [(1,0,'glass',.075),(.97,.06,'neon',.052),(.871,0,'neon',.012)]:
   pipe(m,loop(lambda t:(d*sin(t)**3,d*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))/16,z+.04*cos(t*3))),w,10,True)
  for j in range(17):
   t=j*tau/17
   pipe('neon',[(1.1*sin(t),1.1*cos(t),0),(1.21*sin(t),1.21*cos(t),0)],.009,5)
 elif id==1:
  for rad,m in [(1,'glass'),(.97,'neon'),(.73,'glass')]:hoop(m,0,0,0,rad,.021)
  for j in range(25):
   t=j*tau/25
   pipe('neon' if j%2 else 'glass',[(.8*cos(t),0,.8*sin(t)),(cos(t+.14),.14,sin(t+.14)),(1.16*cos(t+.17),.37,1.16*sin(t+.17))],lambda x:.056*(1-x)+.004,5)
 elif id==2:
  for y in [-.07,.08]:
   for rad in [.62,.98]:hoop('gold',0,y,0,rad,.026)
  for j in range(16):
   t=j*tau/16
   pipe('neon',[(.61*cos(t),0,.61*sin(t)),(.84*cos(t+.18),.16,.84*sin(t+.18)),(cos(t),0,sin(t))],.022,6)
  ring('neon',(0,.27,0),.47,.018)
 elif id==3:
  for j in range(17):
   a=tau*j/17
   length=r(.54,1.39);x=cos(a)*.82;z=sin(a)*.82
   if z>.4:length*=.4
   p=vertex((x*1.34,length,z*1.36))
   base=[vertex((x+.215*cos(t),-.08,z+.215*sin(t))) for t in [i*tau/6 for i in range(6)]]
   for i in range(6):face('neon' if i%3==0 else 'glass',base[i-1],base[i],p)
 else:
  orb('glass',(0,0,0),(.89,.89,.89),1,40,24)
  for j in range(13):
   a=j*tau/13
   pipe('neon' if j%3==0 else 'glass',loop(lambda t:((1+.071*sin(t*5+j))*cos(t),sin(t)*cos(a)+.086*sin(t*7+j),sin(t)*sin(a))),.019,6,True)
 finish(name)
