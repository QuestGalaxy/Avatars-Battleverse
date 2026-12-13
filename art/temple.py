"""Sun court. Run with ONLY_ARENA=sanctuary blender -b -P art/arenas.py."""
for key,col in dict(ivory='ffe6c5',shadowStone='a27ba4',lapis='20449c',sun='ffb630',rose='ef5289',peach='ffadb4',leaf='7bae35',fern='335431',wood='663655',fall='47dfff',silk='3645bb',flame='ffec88').items():mat(key,col)

def foliage(x,y,z,length):
 for a in range(length):
  u=x+.09*sin(a*1.8)
  v=y-.155*a
  w=r(.09,.21)
  poly(random.choice(['fern','leaf','grass']),[(u-w,v),(u+.72*w,v+.08),(u,v-.31)],z+.015*a,.045)

def bedrock(width,top):
 for j in range(19):
  offset=2*(j+.5)/19-1
  x=offset*width
  h=(1.3+3.8*(1-abs(offset)))*r(.56,1.22)
  w=width*.078
  poly(random.choice(['base','shadowStone','ivory']),[(x-w,top),(x+w,top),(x+w*.68,top-.74*h),(x-w*.3,top-h),(x-w,top-.57*h)],r(.1,.6),2.2)
  foliage(x,top+.09,.67,random.randint(3,10))
def grove(x,y,z):
 for j in range(6):
  u=x+(j-2.5)*.77
  h=y+2.1+1.22*cos(j-2.6)+r(0,.53)
  pipe('wood',[(x,y,z),(x-.22,y+.81,z),(u,h-.67,z),(u+.12,h,z)],.16 if j==2 else .094,6)
  for k in range(10):
   orb(random.choice(['peach','rose','peach']) if k>1 else 'wood',(u+r(-.64,.64),h+r(-.3,.4)+k*.082,z+r(-.59,.65)),(r(.46,.87),r(.31,.64),.65),n=8,h=5)
  for k in range(20):
   a,b0,c=u+r(-.92,.92),h+r(.26,1.47),z+r(.6,1.21)
   face(random.choice(['peach','rose','ivory']),vertex((a-.11,b0,c)),vertex((a+.12,b0+.03,c)),vertex((a,b0+.18,c+.1)))

def column(x,y,h,z):
 for dy,w,d,m in [(h*.5,.76,h,'ivory'),(.34,1.12,.68,'shadowStone'),(.7,1.04,.14,'sun'),(h-.26,1.27,.56,'ivory'),(h-.63,1.08,.16,'sun'),(h-.8,.91,.14,'lapis')]:
  block(m,x,y+dy,w,d,z+w*.42,w*.85,.06)
 for a in [-1,0,1]:pipe('cap',[(x+a*.213,y+.75,z+.32),(x+a*.213,y+h-.87,z+.32)],.068,6)

def dome(x,y,z,w):
 orb('lapis',(x,y,z),(w,w*.94,w),n=24,h=12)
 for j in range(11):
  t=j*pi/10
  pipe('sun',[(x+w*cos(a)*cos(t),y+w*.95*sin(a),z+w*cos(a)*sin(t)) for a in [k*pi/20 for k in range(11)]],.052,5)
 for a,m in [(0,'sun'),(-.28,'ivory'),(-.5,'sun')]:block(m,x,y+a,2.24*w,.22,z+w,2*w,.09)
 shard('sun',x,y+1.09*w,.24,1.36,z)
 orb('flame',(x,y+w+.89,z),(.15,.31,.15),n=8,h=4)

def water(x,y,z,w):
 for i in range(9):
  u=x+w*(i/8-.5)
  top=y+r(-.07,.09)
  grid('fall',lambda a,v:(u+(a-.5)*w*.135,top-v*(y+10),z+.37*(1-math.exp(-24*v))+.052*sin(i*2)+.22*v*v),1,7,False)

def court_flag(x,y,z):
 for m,w,d in [('sun',.67,0),('silk',.57,.03)]:
  grid(m,lambda u,v:(x+(u-.5)*2*w,y-v*(3.63-.74*abs(2*u-1)-d*5),z+d+.12*sin(v*8)),6,11,False)
 shard('sun',x,y-1.56,.32,1.54,z+.22)
 shard('neon',x,y-1.56,.18,1.11,z+.24)

# Octagonal solar gate, its two bell towers and stepped terraces.
for i in range(6):
 block('ivory' if i%2 else 'shadowStone',0,-.29*i,16+i*.61,.33,1.4+.35*i,4,.12)
for sign in [-1,1]:
 for j in range(2):column(sign*(3.81+j*1.13),0,6.1,1-j*.73)
 for j in range(3):column(sign*(6+j*.94),0,8.42,-.8)
 dome(sign*6.93,8.78,-.94,1.82)
 court_flag(sign*6.95,7.9,.67)
 grove(sign*8.54,.28,1.14)
 water(sign*5.47,.1,1.43,1.44)
 for j in range(9):foliage(sign*r(7,9),.39,2,random.randint(3,13))
for m,rad,w,z in [('ivory',3.3,1.23,.81),('sun',3.17,.15,1.21),('sun',4.58,.13,1),('lapis',3.72,.51,1.04),('neon',3.56,.07,1.12)]:
 arch(m,0,5.31,z,rad,w,0,pi,32)
for i in range(17):
 t=i*pi/16
 shard('sun',3.99*cos(t),5.31+3.99*sin(t),.11,.46,1.2)
shard('sun',0,9.48,.71,3.04,1.42)
shard('neon',0,9.48,.43,2.18,1.47)
bedrock(9,-1.43)
part('Crown',0,0)
for j in range(3):
 x=(j-1)*3.9
 arch('ivory',x,1.47,0,1.51,.49,0,pi,12)
 arch('sun',x,1.47,.08,1.42,.09)
 column(x-1.95,-3,4.77,-.4)
column(5.85,-3,4.77,-.4)
block('ivory',0,3.52,12.83,.7,.55,2,.28)
block('sun',0,3.94,12.94,.13,.59,2)
for x in [-1.35,1.35]:column(x,4,4.47,0)
dome(0,8.86,0,2.13)
grove(-4.45,4,.1)
water(3.54,4,.61,2)
for j in range(28):foliage(r(-6.28,6.28),4.16,.76,random.randint(3,17))
bedrock(6.53,-2.9)
part('Vista',0,0)
# Lightweight islands for the distant tier.
bedrock(4.2,0)
for x in [-1.59,1.59]:column(x,0,3.4,0)
arch('ivory',0,3.45,0,1.3,.62)
arch('sun',0,3.45,.12,1.91,.09)
water(-2.68,0,.8,1.04)
part('Garden',0,0)
for rad,w,m in [(2.56,.12,'sun'),(2.21,.047,'neon'),(1.51,.068,'sun'),(.74,.06,'sun')]:
 ring(m,(0,0,0),rad,w)
for i in range(16):
 a=i*pi/8
 poly('sun' if i%2 else 'neon',[(d*cos(a+t),d*sin(a+t)) for d,t in [(1.64,0),(2.28,.065),(2.87,0),(2.28,-.065)]],.02)
shard('neon',0,0,.52,2.64,.16)
part('Rotor',0,0)
buttress()

# Sculpt hanging corbels, moss and trailing vines onto the deck and stepping stones.
for label,w,z in [('Deck',9.21,2.42),('Span',3,2.42)]+[('Lift'+str(i),p[2],1.19) for i,p in enumerate(plans[0])]:
 ob=b.data.objects[label]
 small=label.startswith('Lift')
 n=4 if small else int(w*2)
 for j in range(n):
  x=(2*(j+.5)/n-1)*w
  h=r(.32,1.03) if small else r(.79,2.12)
  block(random.choice(['ivory','shadowStone','cap']),x,-h*.5-.23,1.91*w/n,h,z-.24,1.38,.17)
  if not small:
   poly('shadowStone' if j%3 else 'ivory',[(x-w/n,-.56),(x+w/n,-.56),(x+w/n*.8,-h-.96),(x-w/n,-h-.67)],z-.39,2.85)
  if j%3!=1:foliage(x,.09,z+.14,random.randint(2,6 if small else 12))
  for k in range(5):
   orb(random.choice(['leaf','grass','fern']),(x+r(-.21,.21),.01,z+.09),(w/n*.87,r(.085,.164),.22),n=6,h=3)
 part('Trim',0,0)
 trim=b.data.objects['Trim'];trim.location=ob.location
 b.ops.object.select_all(action='DESELECT')
 for o in [ob,trim]:o.select_set(True)
 b.context.view_layer.objects.active=ob;b.ops.object.join()
