"""Landmarks, floating districts and animated machines for the four outer realms."""
mat('glint',['','ffdd7b','ffb522','d5ffff','7fffff'][id])
mat('prism',['','c65839','56313c','6781fa','504bce'][id])
mat('banner','4939b3')
mat('river',['','ff7522','ff4211','96edff','5cceff'][id])

def merge(label):
    part('Detail',0,0)
    ob=b.data.objects[label]
    detail=b.data.objects['Detail']
    detail.location=ob.location
    b.ops.object.select_all(action='DESELECT')
    for o in [ob,detail]:o.select_set(True)
    b.context.view_layer.objects.active=ob
    b.ops.object.join()

def arc_line(m,x,y,z,radius,w,start=0,end=tau):
    pipe(m,[(x+radius*cos(t),y+radius*sin(t),z) for t in [start+(end-start)*k/32 for k in range(33)]],w,6)

def shell(x,y,z,w,h,m):
    grid(m,lambda u,v:(x+w*cos(tau*u),y+h*v,z+w*sin(tau*u)),16,2)

def flange(x,y,z,w):
    for j,m in enumerate(['dark','steel','glint']):
        shell(x,y+j*.107,z,w*(1.15-j*.054),.11,m)

def stack(x,y,z,w,h):
    shell(x,y,z,w,h,'prism')
    for t in [0,.23,.73,.95]:flange(x,y+h*t,z,w)
    for k in range(5):
        block('dark',x+(k-2)*w*.32,y+h*.5,.19*w,.31*h,z+w)
        block('river',x+(k-2)*w*.32,y+h*.5,.09*w,.28*h,z+w+.06)

def bridge(x,y,z,w):
    for dy in [0,1]:
        block('steel',x,y+dy,w,.14,z,.52)
    for j in range(int(w)):
        u=x-w/2+j
        pipe('base',[(u,y+j%2,z),(u+1,y+1-j%2,z)],.115,5)
        block('glint',u,y+.99,.23,.12,z+.12)

def basalt(x,y,z,w,h):
    top=y+h
    edge=r(-.43,.43)
    for sign in [-1,1]:
        poly('base' if sign==1 else 'prism',[(x,y),(x+sign*w,y+.37),(x+sign*w*.81,top-.62),(x+edge,top)],z,.97)
    pipe('river',[(x,y,z+.03),(x+w*.21,y+h*.37,z+.03),(x-w*.09,y+h*.52,z+.03),(x+edge,top,z+.03)],.057,5)
    for i in range(7):
        a=x+r(-.74,.74)*w
        block('glint',a,r(y,y+h*.8),.059,.13,z+.04)

def dome(x,y,z,w):
    profile=[(1,0),(1.15,.4),(1.08,.75),(.82,1.12),(.38,1.43),(.03,2)]
    for j in range(16):
        a=j*pi/8
        def pt(d,t,angle):return (x+w*d*cos(angle),y+w*t,z+w*d*sin(angle))
        path=[pt(d,t,a) for d,t in profile]
        pipe('cap',path,.047,5)
        for i,((d,t),(e,u)) in enumerate(zip(profile,profile[1:])):
            face('prism' if j%2 else 'glass',vertex(path[i]),vertex(path[i+1]),vertex(pt(e,u,a+pi/8)),vertex(pt(d,t,a+pi/8)))
    gem(x,y+2.18*w,z,.14,.56)
    flange(x,y-.14,z,w)

def palace(x,y,z,w,h):
    shell(x,y,z,w,h,'core')
    dome(x,y+h,z,w)
    for i in range(5):
        a=pi*(i+.5)/5
        u=x+w*cos(a);v=z+w*sin(a)
        block('cap',u,y+.59*h,.24*w,h*.49,v+.01)
        block('glint',u,y+.59*h,.13*w,h*.43,v+.063)
        shard('cap',u,y+.825*h,.14*w,.65,v+.08)
    for dy in [.14,.28,.92]:flange(x,y+h*dy,z,w)

def coil(x,y,z,h):
    shell(x,y,z,.53,h,'base')
    for j in range(9):
        v=y+h-.41*j
        shell(x,v,z,.93-.043*j,.17,'steel')
        shell(x,v-.12,z,.61,.08,'glint')
    pipe('steel',[(x,y+h,z),(x,y+h+1.72,z)],.09,6)
    gem(x,y+h+1.32,z,.39,.86)
    for j in range(2):
        arc_line('neon',x,y+h+1.24,z,.69+j*.26,.04)

def wing(sign,x,y,z,size):
    for j in range(7):
        u=x+sign*j*.42*size
        v=y+j*.25*size
        for m,d,offset in [('steel',0,0),('core',.1,.06)]:
            poly(m,[(u+sign*size*a,v+size*b0) for a,b0 in [(d,d),(.34,.81-d),(3.83-j*.25-d,1.83-d),(2.53-j*.24,.53+d)]],z+j*.09+offset,.23)

for side in [-1,1]:
    if id==1:
        stack(side*8.54,-1,-1,1.24,13.4)
        stack(side*10.31,-2,-2,.73,11.63)
        bridge(side*6.9,6.24,1.47,7)
        pipe('chrome',[(side*9,9,1),(side*9,11.7,1),(side*8.7,12,1),(side*5,12,1),(side*4.5,11.6,1),(side*4.5,9,1)],.24,8)
    if id==2:
        for j in range(4):basalt(side*(6+j*1.23),-3,1+j*.09,.91,9-j*1.31)
        # Broken horns and two incandescent eye sockets cut into the caldera.
        for j in range(6):
            x=side*(3.14+j*.67);y=8.36+j*j*.16
            poly('prism' if j%2 else 'base',[(x,y-1+j*.14),(x+side*.91,y+j*.21),(x+side*.69,y+1.3),(x,y+1.39-j*.14)],1.4,.88)
        for tone,z,d in [('base',1.51,0),('river',1.62,.32),('glint',1.72,.58)]:
            poly(tone,[(side*a,v) for a,v in [(.26+d,6.82),(4.9-d,9.81-d),(3.67-d,6.87+d),(.9+d,5.91+d)]],z,.32)
        for j in range(4):shard('steel',side*(2.5+j*.33),5.51-j*.61,.32,-1.48,1.41)
    if id==3:
        palace(side*6.1,-.53,.38,1.48,9.5)
        palace(side*9,-1,.16,.91,6.46)
        for j in range(6):gem(side*(4.52+j),.22,1.76,.72,r(2,5))
    if id==4:
        coil(side*7.6,0,.99,10.43)
        wing(side,side*2.1,6.3,1.34,1.54)
        for j in range(4):
            x=side*(4+j*1.89)
            block('base',x,1.6,1.76,3.6,1.4)
            for k in [-1,0,1]:block('glint',x+k*.45,2.4,.18,1.36,1.48)
            for k in range(3):block('steel',x,.17+k*.26,1.87,.11,1.52)
if id==1:
    for rad,m in [(3.21,'base'),(2.96,'steel'),(2.66,'glint')]:arc_line(m,0,7.7,1.29,rad,.18)
if id==2:
    shard('base',0,6.46,1.42,5.38,1.93)
    gem(0,9.55,2,.53,1.12)
if id==3:
    palace(0,7,-1.48,1.66,4.33)
    for j in range(12):
        a=j*pi/6
        arc_line('cap',1.97*cos(a),5.42+1.97*sin(a),.83,.81,.052)
    arc_line('glint',0,5.42,.91,2.96,.08)
if id==4:
    for j in range(7):block('steel' if j%2 else 'base',0,-j*.38,17-j*1.74,.38,1.42,2,.29)
    gem(0,-1,1.59,1.13,4.58)
merge('Crown')

# Independent airborne silhouette for each world.
if id==1:
    bridge(0,0,0,10)
    for j in [-1,1]:stack(j*2,1,-.5,.76,3.8)
    for x in [-3,3]:gear(x,-.56,.3,.84)
elif id==2:
    for j in range(9):basalt(j-4,-2,r(-.5,.4),.8,6-abs(j-4)*.9)
    for j in range(4):block('river',j*.31-.51,-2.1,.33,9.4,1.04)
elif id==3:
    palace(0,0,0,1.06,5)
    for j in range(9):gem(j-4,0,0,.93,r(1,4))
else:
    for sign in [-1,1]:
        wing(sign,sign*.34,0,0,.84)
    gem(0,.69,.83,.81,3.55)
part('Garden',0,0)
if id==1:
    for j in [-1,0,1]:
        x=j*2.65
        block('base',x,0,2.55,1.65,0,1,.25)
        for y in [.68,-.68]:block('steel',x,y,2.45,.15,.1)
        for k in range(4):block('glint',x-.84+k*.56,.19,.37,.48,.12)
        for k in [-1,1]:gear(x+k*.72,-.83,.11,.36)
elif id==2:
    for j in range(12):
        a=j*pi/6
        basalt(2.73*cos(a),2.73*sin(a),0,.27,r(.45,1.13))
elif id==3:
    for j in range(8):
        a=j*pi/4
        gem(2.21*cos(a),2.21*sin(a),0,.32,.88)
else:
    for j in range(3):
        t=j*tau/3
        arc_line('glint',0,0,0,2.91,.064,t,t+1.35)
        gem(2.91*cos(t),2.91*sin(t),0,.29,.79)
part('Courier',0,0)
if id==1:
    bridge(0,0,0,10)
    part('Rail',0,0)
for side in [-1,1]:
    if id==1:stack(side*4,-.8,1.2,.86,7)
    if id==2:basalt(side*3,-3,1.81,1.4,8)
    if id==3:palace(side*2.86,0,.81,1.12,6)
    if id==4:coil(side*3.49,0,.68,6.77)
merge('Vista')
for label,w,z in [('Deck',9.21,2.42),('Span',3,2.42)]+[('Lift'+str(i),p[2],1.19) for i,p in enumerate(plans[id])]:
    n=5 if label.startswith('Lift') else int(w*2)
    for j in range(n):
        x=w*((j+.5)*2/n-1)
        if id==1:
            block('dark',x,-.17,1.9*w/n,.23,z+.13)
            for k in range(2):
                u=x+(k-.5)*w/n
                poly('steel',[(u-.28*w/n,-.28),(u+.28*w/n,-.28),(u+.54*w/n,-.06),(u,-.06)],z+.17)
            if j%2:pipe('chrome',[(x-.22,-.4,z),(x-.22,-1.08,z),(x+.21,-1.08,z),(x+.21,-.4,z)],.044,5)
        if id==2:
            h=r(.47,1.47)
            poly('prism',[(x-w/n,0),(x+w/n,0),(x+.69*w/n,-h),(x-.36*w/n,-h*.88)],z+.19,.57)
            pipe('river',[(x,-.04,z+.23),(x+.13,-.37*h,z+.23),(x-.09,-.62*h,z+.23),(x,-h,z+.23)],.047,5)
        if id==3:
            orb('cap',(x,-.047,z+.07),(1.4*w/n,r(.09,.21),.26),n=8,h=4)
            if j%2:gem(x,-.23,z+.24,.14,r(.39,1.13))
        if id==4:
            block('base',x,-.38,1.88*w/n,.61,z+.17,.32,.16)
            block('glint',x,-.13,1.63*w/n,.08,z+.21)
            for side in [-1,1]:
                pipe('steel',[(x,-.68,z+.22),(x+side*.74*w/n,-.32,z+.22)],.06,5)
    merge(label)
