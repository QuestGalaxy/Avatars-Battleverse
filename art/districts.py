"""Modular spans, architectural silhouettes and moving details for arenas.py.
All paths below use the same X/Y combat plane and depth as the base deck.
Each module is batched into one Blender mesh, split only by material.
"""
def block(m,x,y,w,h,z=0,depth=.42,cut=0):
    poly(m,[(x-w/2,y+h/2),(x+w/2,y+h/2),(x+w/2-cut,y-h/2),(x-w/2+cut,y-h/2)],z,depth)
def arch(m,x,y,z,radius,width,start=0,end=pi,n=18):
    for j in range(n):
        a=start+(end-start)*j/n;b=a+(end-start)*.97/n
        poly(m,[(x+R*cos(t),y+R*sin(t)) for R,t in [(radius,a),(radius,b),(radius+width,b),(radius+width,a)]],z,.46)
def shard(m,x,y,w,h,z):
    for side,tone in [(-1,m),(1,'steel')]:
        poly(tone,[(x,y),(x+w*side,y+h*.18),(x+w*side*.74,y+h*.72),(x,y+h)],z,.58)
    pipe('neon',[(x,y+.04*h,z+.03),(x,y+.91*h,z+.03)],.037,4)
def pillar(x,y,h,z,w):
    block('cap',x,y+h/2,w,h,z,.92)
    for side in [-1,1]:block('steel',x+side*w*.34,y+h/2,w*.09,h,z+.03)
    for t in [0,.09,.91,1]:
        block('gold' if t in (.09,.91) else 'cap',x,y+h*t,w*1.45,.18,z+.09,.99)
def pennant(x,y,z,h):
    poly('core',[(x-.53,y),(x+.53,y),(x+.45,y-h*.88),(x,y-h),(x-.45,y-h*.88)],z)
    pipe('steel',[(x-.44,y,z+.04),(x-.36,y-h*.84,z+.04),(x,y-h*.95,z+.04),(x+.36,y-h*.84,z+.04),(x+.44,y,z+.04)],.046,5)
    bolt(x,y-h*.52,z+.06,.46)
def buttress():
    # Six-unit expansion bay. The ends meet at precisely the collision plane.
    d=2.42
    slab('cap',3,0,.18,d)
    slab('steel',3,-.18,.20,d-.02)
    slab('base',3,-.38,1.23,d-.1,.14)
    for k in range(6):
        x=k-2.5
        block('steel',x,-.012,.024,.07,d+.012,2*d)
        block('core',x,-.99,.93,1.02,d-.048,.18,.09)
        if id==0:
            for j in range(8):
                a=x+r(-.45,.45)
                face('grass' if j%2 else 'grass2',vertex((a-.09,0,d+.05)),vertex((a+.09,0,d+.05)),vertex((a+.08,r(.05,.19),d)))
            block('cap',x,-1.8,.97,.48,d-.2,3,.08)
            if k%2:
                for j in range(5+k):orb('grass2' if j%2 else 'grass',(x+.07*sin(j),-.2*j,d+.22),(.14,.21,.1),n=5,h=3)
        if id==1:
            for j in range(3):block('dark',x,-.72-j*.2,.72,.12,d+.01)
            pipe('gold',[(x-.36,-.49,d+.03),(x+.36,-1.45,d+.03)],.075,5)
        if id==2:
            length=r(1.5,3.3)
            poly('base',[(x-.54,-.39),(x+.54,-.39),(x+.37,-length),(x-.38,-length-.35)],d+.035,3.4)
            pipe('neon',[(x-.32,-.39,d+.12),(x+.1,-.72,d+.12),(x-.18,-1.1,d+.12),(x+.12,-length,d+.12)],.049,5)
        if id==3:
            gem(x,-1.05,d+.14,.47,r(1.0,2.4))
            gem(x+.34,-.66,d+.2,.18,r(.5,1.5))
        if id==4:
            poly('steel',[(x-.46,-.44),(x+.48,-.44),(x,-2.26)],d+.05,.35)
            bolt(x,-.92,d+.12,.38)
        block('neon',x,-.31,.76,.051,d+.05)
    for side in [-1,1]:
        pipe('steel',[(side*2.96,-.35,d+.08),(side*2.7,-1.59,d+.08),(side*1.4,-2.35,d-.12),(0,-2.62,d-.17)],.11,6)
        pipe('neon',[(side*2.65,-1.59,d+.1),(side*1.37,-2.25,d-.1)],.034,4)
    if id==1:gear(0,-1.72,d+.24,.71)
    if id in (0,4):pennant(0,-.45,d+.24,2.45)
    part('Span',0,0)
def vista():
    # Two outlying districts, offset in depth from the playable ledges.
    if id==0:
        for x,h in [(-3.8,4),(-2,6),(2,6),(3.8,4)]:pillar(x,0,h,0,.61)
        arch('cap',0,6,0,1.7,.6);arch('gold',0,6,.1,2.24,.12)
        for sign in [-1,1]:
            pennant(sign*2,5.29,.21,3.2)
            for k in range(5):orb('grass' if k%2 else 'grass2',(sign*(3.25+.35*k),.4,.04),(.6,.48+r(0,.42),.37),n=7,h=4)
        for k in range(4):block('cap',0,-k*.32,8.6+.45*k,.32,1,1.8)
    if id==1:
        for i,h in enumerate([6.2,9.4,7.8,5.1]):
            x=i*2.24-3.36
            block('base',x,h*.5,1.78,h,0,1.6,.21)
            for y in [h-.26,h-1,h-1.7]:block('steel',x,y,1.97,.29,.13,1.9)
            for y in range(int(h)-2):
                for j in [-1,0,1]:block('neon',x+.44*j,y+.44,.2,.34,.06)
        for y in [1,3.4]:
            block('steel',0,y,10,.18,.45)
            for j in range(5):pipe('dark',[(j*2-5,y,.47),(j*2-4,y+1.14,.47),(j*2-3,y,.47)],.11,5)
        for x in (-4,4):pipe('steel',[(x,1,.65),(x,6,.65),(x*.62,6.4,.65),(x*.62,3,.65)],.23,8)
    if id==2:
        for k,h in enumerate([2.8,4,6.7,7,6,4.4,3.6]):
            x=k*1.4-4.2
            poly('base',[(x-1,-2),(x+1,-2),(x+.51,h),(x-.51,h-.54)],k*.09,1.2)
            pipe('core',[(x+.31,h-.13,1),(x-.31,h*.65,1),(x+.41,h*.49,1),(x-.34,0,1)],.12,6)
        for sign in [-1,1]:
            shard('base',sign*3.5,0,.89,7.5,1.6)
            block('steel',sign*3.5,4.3,1.48,.25,1.7)
        for k in range(7):block('neon',-.66+.22*k,1.4,.19,8.4+r(-1,.2),1.42)
    if id==3:
        for k,h in enumerate([4.2,7,5.9,9.8,6.4,8,4.7]):
            x=(k-3)*1.43
            block('core',x,h*.36,1.5,h*.78,0,1)
            shard('cap',x,h*.67,.8,h*.43,.11)
            for j in range(int(h*.52)):
                block('neon',x,j+.8,.31,.57,.13)
        for k in range(9):shard('glass',k-4,-.5,.8,1.5+r(.2,2.45),.74)
    if id==4:
        for sign in [-1,1]:
            for j in range(3):
                x=sign*(2+j*1.18);h=8-j*1.56
                block('core',x,h*.4,.96,h*.86,.3)
                shard('steel',x,h*.76,.54,2,.6)
                block('neon',x,h*.51,.15,h*.49,.6)
                if not j:pennant(x,h*.75,.84,3.78)
        arch('steel',0,3,.38,2.2,.25);arch('neon',0,3,.44,2.12,.055)
        gem(0,4.2,.6,.69,1.5)
    for k in range(9):
        x=k-4
        poly('base',[(x-.64,0),(x+.64,0),(x+.21,-r(2,4)),(x-.33,-r(2,3))],.1,1.4)
    part('Vista',0,0)
def relic():
    if id==0:
        arch('cap',0,0,0,2.31,.64,0,tau,32)
        for radius in [2.18,2.98]:ring('gold',(0,0,.16),radius,.106)
        for i in range(12):
            t=tau*i/12
            orb('neon',(2.59*cos(t),2.59*sin(t),.26),(.134,.134,.09),n=6,h=4)
    if id==1:gear(0,0,0,2.88)
    if id==2:
        for i in range(8):
            t=tau*i/8
            poly('core',[(u*cos(t+v),u*sin(t+v)) for u,v in [(1.32,-.19),(3.82,-.36),(2.74,.06),(1.33,.19)]],0,.48)
            pipe('neon',[(1.44*cos(t),1.44*sin(t),.14),(3.62*cos(t-.33),3.62*sin(t-.33),.14)],.08,5)
        ring('neon',(0,0,.34),1.12,.085)
    if id==3:
        for i in range(6):
            t=tau*i/6
            for k in [0,1,-1]:
                u=t+k*.82
                pipe('cap',[(1.87*cos(t),1.87*sin(t),0),(1.87*cos(t)+1.14*cos(u),1.87*sin(t)+1.14*sin(u),0)],.117,5)
            pipe('neon',[(0,0,0),(3*cos(t),3*sin(t),0)],.066,5)
        arch('glass',0,0,.04,1.15,.22,0,tau,6)
    if id==4:
        for rad in [1.95,2.6,2.91]:ring('steel' if rad!=2.6 else 'neon',(0,0,0),rad,.079)
        for i in range(8):
            t=tau*i/8
            poly('gold',[(u*cos(t+v),u*sin(t+v)) for u,v in [(2.41,-.17),(3.67,0),(2.41,.17)]],0,.4)
        bolt(0,0,.31,1.62)
    part('Rotor',0,0)
def crown():
    # A single landmark on the central axis. Negative depth prevents scenery
    # from intersecting a player, including during the replay camera orbit.
    if id==0:
        for side in (-1,1):
            for j in range(3):
                x=side*(4.4+j*2.22)
                pillar(x,0,8.9-j*1.7,-j*.92,1.05)
                if j==1:pennant(x,6.28,-.54,3.3)
                for k in range(6):
                    orb('grass2' if k%3==0 else 'grass',(x+r(-.79,.79),8.82-j*1.7+r(0,.35),.32-j*.92),(.39,.32,.33),n=7,h=4)
            for k in range(5):
                x=side*(5.3+.2*k)
                block('cascade',x,1,.21,11+r(-.13,.13),-.84)
            for j in range(13):
                x=side*(4.78+.097*sin(j*.71))
                orb('grass2' if j%2 else 'grass',(x,9-j*.19,.5),(.145,.23,.11),n=5,h=3)
        for radius,w,m in [(3.86,.15,'steel'),(4.01,.81,'cap'),(4.85,.19,'gold')]:
            arch(m,0,8.92,.12,radius,w,n=29)
        for i in range(7):
            t=pi*(i+.5)/7
            gem(4.39*cos(t),8.95+4.39*sin(t),.54,.12,.27)
        gem(0,10.8,.26,.51,1.73)
        for i in range(5):block('cap',0,.34*i,12-i*.75,.34,1-.15*i,.66)
    if id==1:
        for sign in (-1,1):
            for x in [4.7,7.1]:
                block('base',sign*x,4.8,.81,12,.1,1)
                for j in range(10):
                    block('steel',sign*x,j+.45,.96,.135,.26,.88)
                    block('neon',sign*x,j+.21,.23,.13,.29)
            for j in range(5):
                pipe('steel',[(4.7*sign,j*2,.08),(7.1*sign,j*2+1,.08),(4.7*sign,j*2+2,.08)],.143,6)
            for j in range(4):
                h=8.8-j*.66
                pipe('chrome' if j%2 else 'steel',[(sign*(2+j*.68),-1,-.75),(sign*(2+j*.68),h,-.75),(sign*10,h,-.75)],.247,8)
            for j in range(2):gear(sign*(4+j*2.1),3+j,.78,1.25-j*.31)
        block('steel',0,10.8,16,.54,.38)
        for i in range(5):block('cascade',i*.61-1.22,3.01,.39,8.64,-1)
        for y in [1.7,6.62,7.27]:block('dark',0,y,6,.36,.5)
    if id==2:
        for j in range(4):
            arch(['base','steel','base','core'][j],0,4,.03*j,3.52+.55*j,.52,n=18)
        for sign in (-1,1):
            for j in range(5):
                x=sign*(3.98+j*1.21)
                h=[4.4,7.2,11.1,8,5.6][j]
                shard('base',x,-1,1.18,h,.26)
                for k in range(3):block('base',x,h*(.27+k*.071),1.58,.18,.39)
            for j in range(3):
                block('cascade',sign*(1.2+.37*j),1,.35,10-j*.6,-.13)
            pipe('steel',[(sign*3.93,-1,.37),(sign*3.93,4,.37)],.38,8)
        for j in range(11):
            t=j*pi/10
            poly('base',[(u*cos(t+v),4+u*sin(t+v)) for u,v in [(5.42,-.091),(6.73,0),(5.42,.091)]],.27,.91)
    if id==3:
        for side in (-1,1):
            for k in range(5):
                x=side*(3.9+k*1.46)
                h=[10,7.6,8.6,6.4,4.8][k]
                block('core',x,h*.35,1.64,h*.79,-.13,1)
                shard('cap',x,h*.65,1.22,h*.68,.14)
                for j in range(3):
                    block('glass',x+(j-1)*.4,h*.42,.19,h*.44,.32)
                for y in [.18,.66]:block('cap',x,h*y,1.86,.42,.19)
        for i in range(3):
            arch('steel' if i==1 else 'cap',0,5,.29,3.25+i*.35,.35,n=12)
        for i in range(13):
            t=i*pi/12
            gem(3.23*cos(t),5+3.23*sin(t),.5,.26,r(.46,1.57))
        for i in range(12):
            shard('glass',i-5.5,-1.75,.89,r(2.5,4.1),.72)
    if id==4:
        for side in [-1,1]:
            for j in range(4):
                x=side*(4.6+j*1.66);h=12-j*1.9
                block('core',x,h*.3,1.38,h,.14,1.5)
                shard('steel',x,h*.76,.96,h*.27,.35)
                for k in range(4):block('steel',x,h*.69+k*.26,1.62+.14*k,.16,.52)
                block('cascade',x,h*.35,.26,h*.57,.53)
                if j%2==0:pennant(x,h*.62,.63,3.6)
                gem(x,h*1.13,.22,.23,.58)
            for j in range(3):
                arch('gold',0,5.04,-.3,4+j*.45,.1,n=26)
            for k in range(3):
                x=side*(1.35+k*.56)
                pipe('neon',[(x,0,.23),(x,2.5,.23),(x*.61,3,.23),(x*.61,5.1,.23)],.054,6)
        bolt(0,6,.3,1.68)
    part('Crown',0,0)
