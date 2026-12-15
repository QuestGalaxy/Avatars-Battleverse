"""blender -b -t 4 -P art/kingdom.py. Geometry in game coordinates, pivots at joints."""
import bpy,bmesh,random
from math import sin,cos,pi,tau
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(28)
r=random.uniform
V=[];F=[];C=[]
def pt(p,c):
    x,y,z=p; V.append((x,-z,y))
    C.append(tuple(int(c[i:i+2],16)/255 for i in [0,2,4])+(1,))
def save(name):
    m=bpy.data.meshes.new(name)
    m.from_pydata(V,[],F)
    a=m.color_attributes.new(name="Color",type="FLOAT_COLOR",domain='POINT')
    a.data.foreach_set("color",[v for color in C for v in color])
    b=bmesh.new();b.from_mesh(m);bmesh.ops.recalc_face_normals(b,faces=list(b.faces));b.to_mesh(m);b.free()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    V.clear();F.clear();C.clear()
    return o
def profile(x,y,z,w,h,d,steps,c,n=10,tilt=0,axis=0,fac=0):
    k=len(V)
    for j,(v,a) in enumerate(steps):
        for i in range(n):
            q=tau*(i+.5)/n
            radius=a*r(1-fac,1+fac)
            X,Y,Z=w*cos(q)*radius,v*h,d*sin(q)*radius
            if axis==1:Y,Z=-Z,Y
            if axis==2:X,Y=Y,-X
            pt((x+cos(tilt)*X-sin(tilt)*Y,y+sin(tilt)*X+cos(tilt)*Y,z+Z),c)
            if j:
                base=k+(j-1)*n;u=base+i;t=base+(i+1)%n
                F.append((u,t,t+n,u+n))
    F.extend([tuple(range(k,k+n)),tuple(range(len(V)-n,len(V)))])
def box(x,y,z,w,h,d,c,t=0):
    profile(x,y,z,w*.707,h/2,d*.707,[(-1,.93),(-.84,1),(.84,1),(1,.93)],c,4,t)
def bar(x,y,z,w,h,c,axis=0,t=0,n=12):
    profile(x,y,z,w,h/2,w,[(-1,.87),(-.85,1),(.85,1),(1,.87)],c,n,t,axis)
def egg(x,y,z,w,h,d,c,t=0,fac=0,n=10):
    profile(x,y,z,w,h,d,[(sin(a),max(.04,cos(a))) for a in [-1.52,-1,-.55,0,.55,1,1.52]],c,n,t,0,fac)
def thorn(x,y,z,w,h,c,t=0):
    profile(x,y,z,w,h,w,[(0,.8),(.19,1),(.7,.45),(1,.008)],c,7,t)
def ring(x,y,z,radius,width,c,n=20):
    for i in range(n):
        q=tau*i/n
        box(x+radius*sin(q),y+radius*cos(q),z,tau*radius/n,width,width,c,-q)
def gem(x,y,z,w,c):
    profile(x,y,z,w,w*1.6,w*.6,[(-1,.01),(0,1),(.32,.87),(1,.01)],c,6)
gold='e39c45';trim='97704c';iron='34465a';black='152035';white='b8b8af';aqua='31ffff';red='ff2870';fire='ffb62e'
rock=['506077','596780','646e7e','525f72','485673']
def stone():return random.choice(rock)
def tuft(x,y,z):
    for j in range(6):thorn(x+r(-.27,.27),y,z+r(-.2,.2),r(.018,.065),r(.13,.56),random.choice(['448376','94ad4d','709651']),r(-.68,.68))
for kind in range(3):
    for i in range(6):
        x=(i-2.5)*10/6
        for j in range(6):
            box(x,-.23-r(0,.03),(j-2.5)*1.5,1.663,.48,1.49,stone(),r(-.015,.015))
        for j in range(3):
            box(x,-.92-j*.95,4.07,1.65,.93,1.04,stone())
        for z in [4.15,-4.15]:
            box(x,.035,z,1.655,.21,.75,'839399')
            if kind==0:
                box(x,.02,z*.86,1.65,.04,.08,gold)
            for j in range(2):
                tuft(x+r(-.63,.63),.1,z)
        for j in range(6):
            egg(x+r(-.7,.7),-.55-j*.24,4.67,.16,.29,.13,random.choice(['285446','477459','658453']),.24*j,.23,5)
    box(0,-.5,4.56,10,.18,.17,trim)
    if kind==0:
        for z in [-2.6,2.6]:
            box(0,.014,z,9.98,.024,.062,trim)
            for i in [-4,0,4]:bar(i,.018,z,.22,.034,gold,n=4)
        for i in range(24):
            q=tau*i/24
            bar(1.1*sin(q),.016,1.1*cos(q),.139,.02,'a29274',n=6)
    elif kind==1:
        for i in range(72):
            x=r(-5,5);z=random.choice([-1,1])*r(2.6,4.45)
            egg(x,.012,z,.6,.12,.36,'376455',0,.27,6)
            tuft(x,.07,z)
            if i%4==0:gem(x,.36,z,.085,'51ffda')
    else:
        for i in range(45):
            x=r(-5,5);z=r(-4,4)
            box(x,.035,z,r(.14,.55),.1,.18,stone(),r(-.24,.24))
    save('Road'+str(kind))
for tier in [0,1]:
    for i in [-1,1]:
        x=i*4.6
        for y,w,h in [(0,1.38,.76),(.77,1.12,.38),(1.02,.91,.21),(4,.76,5.9),(6.9,.93,.32),(7.2,1.13,.29)]:
            bar(x,y,0,w,h,stone() if y!=1.02 else trim)
        for j in range(8):
            q=tau*j/8
            bar(x+.73*sin(q),4,.73*cos(q),.115,5.6,'778393',n=6)
        for y in [1.5,6.5]:bar(x,y,0,.88,.14,gold)
        for j in range(4):gem(x,2.1+j*.46,.88,.088,fire)
    for i in range(25 if tier==0 else 7):
        q=pi*(i+.5)/25
        box(4.62*cos(q),7.44+4.62*sin(q),0,1.34,.585,1.65,stone(),q)
        box(4.08*cos(q),7.44+4.08*sin(q),.82,.19,.52,.19,trim,q)
    if not tier:
        ring(0,10,0,1.36,.16,gold)
        gem(0,10,0,.63,aqua)
        for j in range(8):
            x=r(-4.8,4.8)
            for k in range(random.randint(4,14)):
                egg(x+.09*sin(k),7.5+(21-x*x)**.5-k*.24 if abs(x)<4.5 else 7-k*.24,.99,.18,.29,.13,'396654',sin(k)*.38,.15,5)
    save(['Cloister','Ruin'][tier])
for i in range(4):
    bar(0,i*.31,0,.69-i*.095,.32,stone())
bar(0,1.65,0,.18,1.4,trim)
bar(0,2.4,0,.6,.26,gold)
for s in [-1,1]:
    thorn(s*.37,2.42,0,.11,1.14,trim,s*.25)
gem(0,2.99,0,.32,fire)
save('Beacon')
for i in range(3):
    for j in range(18):
        x=r(-5,5);z=r(-2,2);h=r(.45,2.5)
        egg(x,h*.14,z,r(.4,1.75),h,r(.42,1.13),stone(),r(-.4,.4),.18,6)
    if i==0:
        for j in range(16):
            x=r(-4.5,4.5);thorn(x,.5,1,r(.13,.59),r(1,4),'5b6591',r(-.6,.6))
            gem(x,r(1,3),1.3,.13,red)
    else:
        bark='443344'
        profile(0,0,0,1,1,1,[(-1,2.3),(1,1.7),(4,.94),(7,.86),(12,.53),(16,.12)],bark,10,r(-.22,.22),fac=.18)
        for s in [-1,1]:
            for j in range(6):
                bar(s*r(.8,2.1),r(6,12),r(-.8,.8),r(.18,.46),r(5,9),bark,t=-s*r(.44,1.2),n=7)
            for j in range(48):
                x=r(.5,6);h=r(8,14)-x*.3
                egg(s*x,h,r(-2,2),r(.55,1.74),r(.61,1.49),1.25,random.choice(['bd6127','db853a','8b3230'] if i==1 else ['206353','22745b','448754','194456']),0,.28,7)
        for j in range(12):
            x=r(-4,4);y=r(1,3)
            bar(x,y,2,.065,1.3,'99ada8')
            egg(x,y+.59,2,.22,.114,.22,"c78a4d" if i==1 else "31c8cd",0,.12,7)
    save(['Spire','Maple','Cedar'][i])
# Hinged relics and articulated sentries
for s in [-1,1]:
    for j in range(3):
        egg(s*(.62+j*.32),.33+j*.17,-.12,.27,.72-j*.11,.14,trim,-s*(.64+j*.19))
        gem(s*(.62+j*.32),.33+j*.17,.04,.105,aqua)
ring(0,0,0,.56,.115,gold,16)
gem(0,0,.1,.34,aqua)
save('Echo')
ring(0,0,0,.85,.16,trim,16)
ring(0,0,0,.6,.11,gold,14)
egg(0,0,0,.48,.51,.49,black)
egg(0,0,.45,.29,.27,.12,red)
egg(0,.02,.55,.086,.21,.05,'fff9bc')
for i in range(5):
    q=tau*i/5
    thorn(.85*sin(q),.85*cos(q),0,.22,.75,iron,-q)
save('Wisp')
for name,c in [('Guard',iron),('King','485760')]:
    egg(0,0,0,1.24,1.3,.83,c,0,.06,14)
    for i in [-1,1]:
        for j in range(3):
            box(i*(.65-.1*j),.43-.43*j,.58,1.12,.36,.55,stone(),i*.25)
            box(i*(.65-.1*j),.28-.43*j,.91,1.11,.07,.09,trim,i*.25)
        egg(i*.61,-1.15,0,.46,.59,.49,black)
        box(i*.74,-1.71,.1,1,.74,1.24,c)
        box(i*.74,-1.94,.1,1,.12,1.28,gold)
        thorn(i*.98,.47,-.29,.34,1.4,trim,-i*.42)
    ring(0,.08,1,.53,.135,gold,14)
    gem(0,.08,1.1,.32,red)
    save(name)
    egg(0,0,0,.94,.86,.84,c,0,.04,14)
    box(0,-.02,.68,1.63,.63,.42,black)
    for i in [-1,1]:
        egg(.36*i,-.02,.91,.265,.084,.044,fire if name=='Guard' else red,i*.32)
        box(i*.53,.25,.87,1.08,.21,.26,trim,i*.32)
        thorn(i*.72,.34,0,.26,1.19,gold,-i*.45)
        box(i*.77,-.41,.6,.24,.55,.36,c,-i*.3)
    if name=='King':
        for i in range(-3,4):thorn(i*.24,.52,.48,.14,1.05-abs(i)*.17,gold,-i*.13)
        gem(0,.74,.83,.19,red)
    save(name+'Head')
    egg(0,0,0,.73,.69,.73,c)
    bar(0,-.51,.16,.44,.93,black,t=.05)
    bar(0,-1,.28,.73,.95,c)
    for y in [-.61,-1.33]:bar(0,y,.28,.78,.18,gold)
    box(0,-1.69,.52,1.17,.81,1.08,iron)
    for i in range(4):box(-.45+i*.3,-1.83,1,.27,.66,.41,trim)
    for i in [-1,0,1]:thorn(i*.35,.36,.1,.17,.82,gold,-i*.36)
    save(name+'Arm')
egg(0,0,0,1.43,.68,.61,black)
for j in range(5):
    egg(.81-j*.38,.22,0,.4,.65-j*.036,.76,iron,-.32)
    thorn(.81-j*.38,.65,0,.2,.62,trim,.78)
for s in [-1,1]:
    for i in range(3):egg(.55-i*.4,.16,.74*s,.084,.26,.08,red,-.34)
save('Hound')
for s in [-1,1]:
    box(1.16,.12,s*.33,1.14,1,.55,'554259',-.23)
    thorn(1.17,.54,s*.36,.28,.91,trim,.4)
    egg(1.43,.18,s*.62,.27,.085,.075,red,-.31)
    for j in range(4):thorn(1.43+j*.16,-.15,s*.27,.081,.29,white,pi)
box(1.8,-.02,0,.88,.47,.69,black)
box(1.86,-.46,0,.87,.14,.61,trim,.11)
for i,(x,y,z) in enumerate(V):V[i]=(x-.91,y,z)
save('HoundMask')
egg(0,-.27,0,.24,.54,.27,iron,-.27)
bar(.11,-.68,0,.18,.69,trim,t=.11)
box(.24,-1,0,.61,.31,.39,black)
save('Paw')
for i in range(6):
    length=3.65-i*.26
    a=.45+i*.28
    x=-sin(a)*length*.5;y=cos(a)*length*.5
    egg(x,y,0,.26,length*.56,.16,'3985ad',a,n=7)
    egg(x,y,.12,.073,length*.51,.08,aqua,a,n=6)
    box(x*.42,y*.42,.24,.17,1.15,.16,gold,a)
ring(0,0,.15,.44,.14,gold,12)
gem(0,0,.2,.23,aqua)
save('Pinion')
for i in range(4):
    ring(0,0,.08*i,2.8+.12*i,.12,trim if i%2 else gold,32)
for i in range(8):
    a=tau*i/8
    gem(3.28*cos(a),3.28*sin(a),0,.19,aqua)
save('Halo')
# The reliquary. Gold leading, alternating panes and twelve lancets.
for radius,width,col in [(5.35,.64,iron),(5.09,.2,gold),(4.8,.35,trim),(4.59,.09,aqua),(2,.17,gold),(1.3,.33,iron),(1.13,.07,gold)]:
    ring(0,0,0,radius,width,col,48)
for i in range(12):
    a=tau*i/12
    def radial(dist,z,w,h,d,col):
        egg(dist*sin(a),dist*cos(a),z,w,h,d,col,-a,n=8)
    radial(3.23,-.19,.84,1.6,.12,'11799d' if i%2 else '343c83')
    radial(3.31,-.03,.47,1.15,.1,'46eaff' if i%2 else '9272df')
    radial(3.24,.1,.12,.83,.09,white)
    radial(1.52,.12,.3,.57,.16,fire)
    radial(5.32,.27,.21,.69,.26,gold)
    a+=pi/12
    box(3.31*sin(a),3.31*cos(a),0,.15,2.9,.32,trim,-a)
gem(0,0,.1,.87,aqua)
save('Rose')
for s in [-1,1]:
    for z in [-.8,.8]:
        x=s*4.8
        bar(x,1,z,.93,22,stone(),n=8)
        for y in [-3,1,8.5,11.6]:
            bar(x,y,z,1.21,.77,iron,n=8)
            bar(x,y+.4,z,1.18,.14,gold,n=8)
        thorn(x,11.7,z,1.25,6.2,'155164')
        thorn(x,16,z,.3,3.6,gold)
    for k in range(10):
        a=(k+.5)*.148
        box(s*4.8*cos(a),8+4.8*sin(a),0,1.27,.75,1.6,stone(),s*a)
        box(s*4.22*cos(a),8+4.22*sin(a),.83,.14,.66,.2,gold,s*a)
box(0,9,0,9.8,.58,1,trim)
for k in range(5):bar(0,13+k*.75,0,4.9-k*.96,.89,'275068',n=8)
thorn(0,16,0,.56,4,gold)
save('Belfry')
profile(0,0,0,1,1,1,[(-5,2.64),(-4.8,2.66),(-4.1,1.99),(-2,1.62),(-1.3,1.42),(-.91,.72),(-.4,.47),(0,.38)],'ac633b',32)
for y,w in [(-4.82,2.68),(-4.28,2.22),(-3.92,1.99),(-1.66,1.64),(-1.84,1.69)]:
    bar(0,y,0,w,.14,gold,n=32)
for i in range(16):
    a=tau*i/16
    gem(1.87*cos(a),-3,1.87*sin(a),.34,fire if i%2 else gold)
egg(0,-5.2,0,.57,.63,.57,gold)
save('Chime')
# Split silk pennant. Its local height controls the wind envelope.
for i in range(16):
    for x,w,c in [(0,1.71,'8a2049'),(-.89,.12,gold),(.89,.12,gold)]:
        box(x,-i*.4,0,w,.42,.085,c)
for s in [-1,1]:
    box(.45*s,-6.44,0,1.31,.14,.1,gold,.72*s)
    box(.39*s,-3,.1,.17,1.65,.12,gold,-.51*s)
gem(0,-3.8,.13,.34,fire)
bar(0,.14,0,.12,2.57,trim,axis=2)
save('Silk')
for i in range(22):
    x=r(-2.4,2.4)
    box(x,-9,r(-.45,.45),r(.26,.65),20,.3,'129dcf')
    egg(x,-18.5,.32,.85,r(.5,1.6),.61,white)
save('Cascade')
# Counterweight struts below the vaulted spans
for s in [-1,1]:
    box(2.6*s,-3,0,.67,7,.78,iron,-s*.81)
    box(2.6*s,-3,.42,.09,7,.08,gold,-s*.81)
bar(0,-6,0,1.1,10,iron)
for y in [-2,-3.3,-6]:bar(0,y,0,1.32,.23,trim)
ring(0,-2,1.2,.78,.2,gold)
gem(0,-2,1.31,.41,aqua)
save('Vault')
# Riveted bracers with a luminous inset, fitted in wrist space
for name,col in [('Storm',aqua),('Ember',red)]:
    for d,w,c in [(-.13,.32,trim),(0,.34,black),(.12,.33,gold)]:
        bar(0,d,0,w,.14,c)
    for i in range(6):
        a=tau*i/6
        gem(.34*cos(a),0,.34*sin(a),.095,col)
    save(name+'Cuff')
# Sunken court bestiary. Individual parts pivot at their attachment points.
for name,col in [('Kite','41527f'),('Scarab','17656e'),('Lynx','68244c')]:
    beetle=name=='Scarab'
    egg(0,0,0,1.26,.83,.8,black,n=16)
    for s in [-1,1]:
        egg(-.22,.32,s*.41,1.06,.76,.49,col,-.18,n=14)
        for i in range(4):
            x=.53-i*.42
            thorn(x,.73,s*.36,.19,.38+.13*i,gold if i==0 else col,.63)
            egg(x,.19,s*.87,.084,.28,.054,red,-.4)
    if beetle:
        thorn(.77,.28,0,.35,1.67,gold,-.73)
        thorn(1.7,1.24,0,.19,.67,gold,.14)
    save(name)
    egg(.14,.04,0,.72,.61,.64,col,n=14)
    for s in [-1,1]:
        egg(.57,.08,s*.45,.29,.135,.14,red,-.34)
        egg(.43,.32,s*.48,.43,.115,.15,trim,-.28)
        if name=='Lynx':
            thorn(-.16,.38,s*.32,.31,.87,col,.33)
            thorn(.68,-.21,s*.28,.12,.55,white,pi)
        if beetle:thorn(.41,-.29,s*.33,.19,.89,trim,-1.4)
    if name=='Kite':thorn(.51,-.08,0,.26,.88,gold,-1.87)
    gem(.73,.37,0,.12,fire)
    save(name+'Mask')
for i in range(7):
    a=.27+i*.2
    l=3.2-i*.19
    for z,w,c in [(0,.31,'31345c'),(.16,.066,red)]:
        egg(-l*.48*sin(a),l*.48*cos(a),z,w,l*.56,.16,c,a,n=8)
save('Quill')
for j in range(3):
    egg(-.21*j,.16*j,0,.23,.31,.24,iron,.65)
thorn(-.42,.39,0,.2,1.12,red,.73)
save('Barb')
box(.28,-.21,0,.83,.27,.32,trim,-.49)
thorn(.6,-.31,0,.22,.84,black,-2.93)
save('Claw')
# Fractured enamel bridge. Branching seams mark the panels that give way.
for broken in (False,True):
    for i in range(5):
        x=2*i-4
        for j in range(5):
            z=1.8*(j-2)
            box(x,-.19,z,1.995,.38,1.796,'225bb0')
            if broken and (i+j)%2:
                ax=x-.98;az=z+r(-.5,.5)
                for k in range(6):
                    bx=ax+.333; bz=z+r(-.55,.55)
                    dx=bx-ax;dz=bz-az
                    start=len(V)
                    box(0,.025,0,(dx*dx+dz*dz)**.5,.04,.04,'daffff')
                    for q in range(start,len(V)):
                        vx,vy,vz=V[q]
                        length=(dx*dx+dz*dz)**.5
                        V[q]=((ax+bx)*.5+(vx*dx+vy*dz)/length,-(az+bz)*.5+(vy*dx-vx*dz)/length,vz)
                    ax=bx;az=bz
        for s in [-1,1]:
            box(x,-.27,s*4.47,2,.62,.24,trim)
            box(x,.03,s*4.25,2,.06,.112,aqua)
            gem(x,-.31,s*4.64,.27,aqua)
            thorn(x,-.39,s*4.25,.62,r(1.4,3.9),'225bb0',pi)
    save('Fracture' if broken else 'Glass')
for s in [-1,1]:
    bar(5.24*s,-2,0,.59,20,iron)
    for y in [-5,-3,0,3,5]:
        bar(5.24*s,y,0,.72,.25,trim)
    thorn(5.24*s,8,0,.74,5,gold)
    box(2.6*s,-5.6,0,5.3,.58,.8,iron)
save('Frame')
ring(0,0,0,.21,.069,gold,10)
save('Link')
# Aqueduct lip and abutments
for s in [-1,1]:
    x=s*5.32
    bar(x,-8,0,1.39,16,iron,n=8)
    for i in range(3):
        bar(x,-.72-i*3,0,1.54,.39,trim,n=8)
        box(s*(3.5+i*.67),-.57,0,1.12,1.3,2.1,stone())
    box(s*3.35,-3,0,.86,6,1.5,iron,.68*s)
box(0,-.47,-.7,11.4,1.25,1.4,stone())
box(0,.08,-.13,11.5,.23,1.3,'129dcf')
save('Sluice')
# The Last Bell. Seven gilded vanes rotate independently of the sentinel's core.
violet='ad63ff'; enamel='303450'; wine='812244'
for i in range(7):
    a=(i-3)*.46
    def spoke(rad): return (rad*sin(a),rad*cos(a))
    x,y=spoke(1.43)
    thorn(x,y,0,.45,1.86-.16*abs(i-3),enamel,-a)
    thorn(x,y,.29,.17,1.94-.16*abs(i-3),gold,-a)
    x,y=spoke(1.69)
    gem(x,y,.51,.19,red)
ring(0,0,0,1.64,.16,gold,32)
ring(0,0,.1,1.47,.09,red,32)
save('SunDial')
for s in [-1,1]:
    for k in range(3):
        egg(s*(.57+.31*k),.62-.11*k,.75,.68,.42,.69,enamel,s*.21)
        box(s*(.57+.31*k),.63-.11*k,1.4,.19,.72,.12,gold,-s*.39)
    for k in range(5):
        thorn(s*(.38+.15*k),-.45-k*.17,.78,.29,1.24-.09*k,wine,pi-s*.25)
ring(0,0,1.55,.63,.16,gold,12)
ring(0,0,1.56,.46,.06,red,12)
gem(0,0,1.61,.37,fire)
save("Regalia")
# High collar, hollow mask, suspended pauldrons and a constellation of runes.
profile(0,0,0,.95,1,.73,[(-1,1.05),(-.5,.77),(.12,.55),(.67,1.1),(.85,.66)],enamel,12)
for i in range(10):
    a=tau*i/10
    thorn(.81*sin(a),-.61,.69*cos(a),.19,.68+.23*cos(a*3),wine,pi)
    gem(.69*sin(a),-.24,.56*cos(a),.14,violet)
egg(0,1.03,0,.88,.98,.76,enamel)
egg(0,1.01,.38,.71,.79,.61,black)
for s in [-1,1]:
    thorn(s*.66,1.31,0,.21,.92,gold,-s*.4)
    egg(s*.29,1,.96,.2,.073,.086,violet,s*.3)
    box(s*.52,1.39,.73,.93,.13,.19,gold,s*.39)
gem(0,.22,.91,.25,violet)
save('Oracle')
ring(0,0,0,.48,.09,gold,12)
gem(0,0,.13,.32,violet)
save('Sigil')
# Crown-road marker and debris. All pivots rest at the fracture plane.
for i in range(3):bar(0,.18+i*.3,0,.83-i*.14,.35,stone(),n=8)
bar(0,1.86,0,.46,2,iron,n=8)
for y in [1,2.56,2.84]:bar(0,y,0,.54,.14,gold,n=8)
for i in [-1,1]:thorn(.31*i,2.71,0,.17,1.04,gold,-i*.24)
gem(0,3.29,0,.32,aqua)
save('Reliquary')
egg(0,0,0,.34,.31,.29,stone(),.4,.32,n=6)
box(0,.13,0,.45,.11,.46,trim,.29)
save('Chip')
for i in range(9):
    a=tau*i/9
    for k in range(3):
        d=.35+.61*k
        start=len(V)
        box(0,0,0,.83,.023,.11-.024*k,'17172b')
        for j in range(start,len(V)):
            x,y,z=V[j];q=a+.18*cos(2*k)
            V[j]=(d*cos(a)+x*cos(q)-y*sin(q),d*sin(a)+x*sin(q)+y*cos(q),z)
save('Rift')
# Multi-layer, wind-swept arch silhouettes above the final gate
for s in [-1,1]:
    for j in range(3):
        x=(6.8+j*1.5)*s
        y=11-j*1.9
        bar(x,y/2-2,0,.87,y+4,iron,n=8)
        for h in [0,y-1,y]:bar(x,h,0,1.09,.28,gold,n=8)
        thorn(x,y,0,1.1,4.5,trim)
        gem(x,y+4.6,0,.4,fire)
        box(x,y*.5,1,.25,y-.6,.18,gold)
    for k in range(13):
        a=(k+.5)*pi/26
        box(s*6.8*cos(a),10+6.8*sin(a),0,1.6,.84,2,stone(),s*a)
        box(s*6.15*cos(a),10+6.15*sin(a),1.06,.16,.79,.17,gold,s*a)
save('LastGate')
base=Path(__file__).resolve().parents[1]
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'art/kingdom.blend'))
bpy.ops.export_scene.gltf(filepath=str(base/'public/kingdom.glb'),export_format='GLB',export_vertex_color='ACTIVE')
