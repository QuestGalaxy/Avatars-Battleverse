"""Run blender -b -t 4 --python-exit-code 1 -P art/motion.py from the game directory.
Right-facing actions. Bake Blender's interpolated bone deltas and projected strike
centres for both the fixed-step simulation and the renderer.
"""
import bpy as b, math, json, os
from mathutils import Vector, Quaternion
from math import radians as rad,sin,cos,pi
from pathlib import Path
root=Path.cwd()
tracks=[]
cameras=[]
joints='Hip Chest Head ArmR ElbowR HandR ArmL ElbowL HandL ThighR BootR ThighL BootL'.split()
# windup frames, hold frames, recovery frames, lateral reach, elevation, shoulder turn, lead limb
moves={
'jab':(4,3,9,2.48,1.67,19,'HandR'),'cross':(5,3,9,2.54,1.91,58,'HandL'),
'finish':(6,4,12,2.68,2.07,29,'HandR'),'upper':(5,4,10,2.43,2.25,21,'HandR'),
'sweep':(5,4,12,2.38,.63,18,'BootR'),'rush':(4,4,13,2.74,1.56,33,'HandR'),
'smash':(5,5,16,2.87,1.83,33,'HandR'),'counter':(3,4,11,2.71,1.98,27,'HandR'),
'air':(4,4,9,2.47,1.66,16,'BootR'),'meteor':(5,5,11,2.26,.68,31,'HandR'),
'rise':(4,5,10,2.38,2.39,28,'HandR'),'dive':(4,4,12,2.59,1.21,24,'BootR'),
'drive':(5,4,10,2.61,1.64,22,'HandR'),'burst':(6,5,14,2.84,1.89,42,'HandR'),
'heel':(5,4,10,2.49,1.95,26,'BootR'),'crush':(7,5,15,2.63,.99,24,'HandR')}
moves.update({
 'surge':(6,5,15,3.24,1.72,48,'HandR'),
 'vault':(5,6,16,2.64,2.64,35,'BootR'),
 'quake':(8,5,16,2.99,.79,29,'HandL'),
 'reversal':(7,5,13,3.11,1.97,67,'BootR')})
moves.update({
 'ledgeHit':(6,5,15,2.87,1.25,34,'BootR'),
 'backAir':(6,4,13,2.84,1.81,66,'BootR'),
 'pivot':(5,4,13,2.72,1.43,54,'HandL'),
 'plunge':(6,5,17,2.36,.45,23,'BootR'),
 'lowCross':(5,4,10,2.53,.96,33,'HandL'),
 'airEnd':(7,5,16,2.69,1.43,51,'HandR')})
moves.update({
 'linkPulse':(5,4,13,2.77,1.84,43,'HandR'),
 'linkSky':(5,5,13,2.73,2.13,33,'BootR'),
 'linkFloor':(6,4,14,2.67,1.26,51,'BootR'),
 'linkRush':(6,4,16,2.91,1.61,49,'HandL')})
moves['riposte']=(4,5,14,2.87,1.76,42,'HandR')
exec((root/"art/impact.py").read_text())
for id,name in enumerate(['volt','fury','aero','ion','blaze']):
 fury=id==1
 b.ops.wm.open_mainfile(filepath=str(root/'art'/f'{name}.blend'))
 scene=b.context.scene;scene.render.fps=60;scene.frame_start=1
 arm=b.data.objects['VoltRig'];bones=arm.pose.bones;anim=arm.animation_data_create()
 bank={};tracks.append(bank)
 def start(label):
  global action
  action=b.data.actions.new(name.upper()+' • '+label);action.use_fake_user=True;anim.action=action
 def pose(n,x=0,y=0,z=0,dx=0,dy=0,dz=0,scale=1):
  p=bones[n];p.rotation_mode='XYZ';p.rotation_euler=(rad(x),rad(-z),rad(y));p.location=(dx,-dz,dy);p.scale=(scale,)*3
 def reset():
  for n in joints:pose(n)
 def key(i):
  for n in joints:
   for field in ['rotation_euler','location','scale']:bones[n].keyframe_insert(data_path=field,frame=i+1,group=n)
 def bake(label,end,tip=None,active=0,hold=0):
  data=[]
  for i in range(end+1):
   scene.frame_set(i+1);row=[]
   for n in joints:
    p=bones[n]
    row.extend([round(v*1000) for v in (*p.location,*p.rotation_euler,p.scale.x)])
   v=bones[tip or 'Head'].head
   row.extend([round((v.x*cos(pi/5)-v.y*sin(pi/5))*1000),round(v.z*1000)])
   data.append(row)
  bank[label]=[active,hold,data]
  if tip:print(name,label,data[active][-2:])
 for label,(wind,hold,recover,reach,h,twist,tip) in moves.items():
  if fury:
   wind+=1;recover+=1;reach-=.07;twist+=7
   if label in ('air','dive','heel'):tip='HandR';h+=.12
  if id==2:
   reach+=.07;twist+=12;h+=.14
   if label in ('rush','finish','drive'):tip='BootR'
  elif id==3:
   twist*=.56;reach+=.095;recover+=1
   if label in ('air','heel'):tip='HandR'
  elif id==4:
   twist+=9;wind+=1;recover+=1
   if label in ('finish','crush'):tip='BootR'
  if label in ('surge','vault','quake','reversal'):
   wind+=[-1,1,0,1,0][id]
   twist+=[4,14,-5,-17,23][id]
   reach+=[.18,.05,.13,.08,.07][id]
   if id==1:tip='HandR'
   if id==2 and label!='quake':tip='BootR'
   if id==3:tip='HandL'
  # Different silhouettes and release arcs per fighting school.
  if label in ('ledgeHit','backAir','pivot','plunge','lowCross','airEnd'):
   tip=[tip,'HandR','BootR','HandL','BootR' if label!='pivot' else 'HandR'][id]
   wind+=[-1,1,0,0,1][id];twist+=[12,8,21,-16,15][id]
  linked=label.startswith('link')
  if linked:
   branch=['linkPulse','linkSky','linkFloor','linkRush'].index(label)
   tip=[('HandL','BootR','BootR','HandR'),('HandR','HandL','HandR','HandR'),('BootR','BootR','HandL','BootR'),('HandL','HandR','HandL','HandR'),('BootR','HandL','BootR','HandR')][id][branch]
   wind+=[-1,1,-1,0,0][id];recover+=[-2,2,-1,0,1][id]
   twist+=[8,14,19,-15,10][id]
  if label=='riposte':
   tip=['HandL','HandR','BootR','HandL','BootR'][id]
   twist+=[18,12,23,-15,16][id];h+=[.14,.31,.16,-.23,-.33][id]
  kick=tip.startswith('Boot');cross=tip=='HandL'
  # Lead, linger and follow-through vary independently of damage.
  if label in ('finish','smash','burst','crush','airEnd','plunge'):
   wind+=[0,3,-1,1,2][id];hold+=[0,2,0,1,1][id];recover+=[-1,4,-1,2,3][id]
  elif label in ('air','dive','heel','rise','meteor','backAir'):
   wind+=[0,1,-1,1,0][id];hold+=[0,0,1,0,1][id];recover+=[0,2,-2,1,0][id]
  elif label in ('drive','pivot','rush','upper','sweep','cross'):
   recover+=[-2,1,0,2,1][id];wind+=[-1,1,0,0,1][id]
  wind=max(3,wind)
  end=wind+hold+recover;start(label)
  for i,drive,coil,drag in strike_beats(wind,hold,end):
   reset()
   # Break the linear pullback. Fury coils low, Volt snaps back to guard.
   if i>wind+hold-1:
    drag*=[.57,1.27,.9,.7,1.11][id]
    drive*=[.74,1.18,.9,.8,1.07][id]
   if i==wind-2: coil*=[.8,1.14,.92,.72,1.03][id]
   lean=(10 if kick else [14,21,9,11,23][id])*drive-(20 if fury else 12)*coil+4*drag
   dip=(.195 if fury else .104)*coil+(.15 if label in ('sweep','crush') else .035)*drive
   impulse=[.24,.19,.18,.12,.26][id]
   recoil=[.11,.21,.09,.065,.16][id]
   dip*= [1.05,1.29,.67,.6,1.18][id]
   pose('Hip',0,0,0,impulse*drive-recoil*coil,-dip,.06*drive)
   lean+=([4,8,-4,-6,5][id]*drive-[4,11,-3,3,8][id]*coil)
   pose('Chest',4*drive,(twist if cross else -twist)*drive+coil*(-22 if cross else 21),-lean,.17*drive,.04*drag,.09*drive)
   pose('Head',-4+4*coil,(-twist if cross else twist)*.76*drive-13*coil,lean*.61+drag*6,0,-.05*coil,-.04*drive)
   for k,side in [('R',1),('L',-1)]:
    hit=tip[-1]==k
    pose('Arm'+k,-10*coil if hit else (-25 if fury else -14)*drive,side*12*drive,side*(-26*coil if hit else 20*drive),0,.09*drive,-.23*coil if hit else .15*drive)
    pose('Elbow'+k,-12*coil,0,side*15*coil)
    pose('Thigh'+k,side*[12,14,26,8,18][id]*drive,0,side*11*drive)
    pose('Boot'+k,-side*[12,14,26,8,18][id]*drive,0,-side*11*drive,side*.12*drive,dip,0)
   if label in ('surge','vault','quake','reversal','ledgeHit','backAir','pivot','plunge','lowCross','airEnd'):
    arc={'surge':-12,'vault':28,'quake':-26,'reversal':21,'ledgeHit':-13,'backAir':19,'pivot':-15,'plunge':-32,'lowCross':-13,'airEnd':-22}[label]
    shoulder=[-24,19,-35,0,29][id]
    pose('Chest',shoulder*drive*.45,twist*(coil*.56-drive*.74),arc*drive-14*coil,.15*drive,.055*drag,.08*drive)
    pose('Head',-shoulder*drive*.21,twist*(drive*.52-coil*.45),-arc*.58*drive+drag*8,0,-.066*coil,0)
    off='L' if tip[-1]=='R' else 'R'
    pose('Arm'+off,shoulder*drive,25*coil,[38,-46,65,-17,41][id]*drive,0,.12*drive,-.1*drive)
    pose('ThighL',[18,31,43,14,29][id]*drive,12*coil,-13*drive)
    pose('BootL',-20*drive,0,13*drive,0,dip,.1*drive)
   if label=='riposte':
    coilTurn=[26,38,33,-28,30][id]*coil
    pose('Chest',-14*coil+11*drive,coilTurn-twist*drive,13*coil-23*drive,.18*drive,.08*drive,-.16*coil)
    pose('Head',6*coil,-coilTurn*.62+twist*.72*drive,9*drive-16*drag)
    pose('Hip',0,0,0,.26*drive-.14*coil,-dip,.13*drive)
   if linked:
    # Sweep, aerial scissor, floor break and lunging shoulder. Follow through the impact.
    pitch=[13,-18,27,22][branch]*drive-13*coil
    roll=[-15,18,-25,-19][branch]*drive+[9,-12,9,18][branch]*coil
    yaw=twist*(drive+.26*drag-.59*coil)*(-1 if not cross else 1)
    pose('Chest',pitch,yaw,roll,.12*drive,.03*drag,.06*drive)
    pose('Head',-pitch*.52,-yaw*.71,-roll*.65+drag*8,0,-.07*coil,0)
    side='L' if tip[-1]=='R' else 'R'
    pose('Arm'+side,[13,24,-28,12,35][id]*drag,28*coil,[32,59,-26,24][branch]*drive,0,.12*drive,-.12*coil)
    if branch==1:
     pose('ThighL',38*drive,0,-17*drive)
     pose('BootL',-29*drive,0,24*drive,0,.18*drive,-.1*drive)
    if branch==2:pose('Hip',0,0,0,.17*drive,-.21*drive-.1*coil,0)
   # Plant, release and settle. The hand/boot solve below preserves the strike centre.
   heavy=label in ('finish','smash','quake','burst','crush','airEnd','meteor','linkFloor')
   weight=[.82,1.28,.72,.63,1.16][id]*(1.24 if heavy else 1)
   lead=-1 if cross else 1
   rear='L' if tip[-1]=='R' else 'R'
   push=sin(pi*(i-wind+1)/(hold+1)) if wind<=i<wind+hold else 0
   settle=weight*(drag+.42*push)
   hip=bones['Hip']
   hip.location.x+=weight*(.075*push-.064*coil)+(.08 if id==0 else .026)*drag
   hip.location.z+=weight*(.062*push-.049*coil-.045*drag)
   hip.rotation_euler.z+=rad(lead*(coil*11-drive*7+settle*4))
   chest=bones['Chest']
   chest.rotation_euler.z+=rad(lead*([11,19,16,6,15][id]*coil-9*settle))
   chest.rotation_euler.y+=rad([6,13,-7,3,11][id]*settle)
   bones['Head'].rotation_euler.y-=rad(8*settle+weight*5*coil)
   bones['Head'].rotation_euler.z-=rad(lead*(7*coil-5*settle))
   bones['Arm'+rear].rotation_euler.x+=rad([28,-34,46,16,-22][id]*drive-15*settle)
   bones['Hand'+rear].rotation_euler.y+=rad(lead*(21*coil-18*settle))
   if not kick:
    # Counter the hip translation at the rear foot as the torso follows through.
    bones['BootL'].location.x-=hip.location.x*.74
    bones['ThighR'].rotation_euler.x+=rad(weight*(13*coil-7*push))
    bones['BootR'].rotation_euler.x-=rad(weight*(13*coil-7*push))
   # Counterbalance and head drag keep the leading limb readable.
   rear='L' if tip[-1]=='R' else 'R'
   p=bones['Elbow'+rear];p.rotation_euler.x+=rad([17,-22,32,-14,28][id]*drive-16*coil)
   bones['Head'].rotation_euler.y+=rad([4,8,-6,2,7][id]*drag)
   accent(label,coil,drive,drag,lead,rear)
   # Transfer from the planted heel through the spine before solving contact.
   load=weight*(coil-.54*push)
   hip.location.z-=.042*load
   chest.rotation_euler.x+=rad([7,12,-6,4,9][id]*load)
   bones['Arm'+rear].rotation_euler.z+=rad(lead*([12,-21,26,8,-16][id]*coil+12*drag))
   bones['Elbow'+rear].rotation_euler.y+=rad(-lead*18*(push-drag))
   bones['Hand'+rear].rotation_euler.x+=rad(16*settle-11*coil)
   if not kick:
    bones['ThighL'].rotation_euler.x-=rad(9*load)
    bones['ThighR'].rotation_euler.y+=rad(lead*6*load)
   if drive:
    b.context.view_layer.update()
    # Aim in camera space. Distribute the extension along the chain.
    target=Vector((reach*cos(pi/5),-reach*sin(pi/5),h+drag*(.39 if label in ('upper','rise') else -.22 if label in ('meteor','crush') else .07)))
    if linked:target.z+=[.19,.43,-.54,-.11][branch]*drag
    delta=(target-bones[tip].head)*drive
    for n,f in ([('ThighR',.42),('BootR',.58)] if kick else [('Arm'+tip[-1],.14),('Elbow'+tip[-1],.57),(tip,.29)]):
     p=bones[n];p.location+=p.parent.matrix.to_3x3().inverted()@(delta*f)
     p.scale=(1+drive*(.32 if n==tip and fury else .22 if n==tip else .065),)*3
    if wind<=i<wind+hold:
     # Scaling the upper chain changes its endpoint. Solve after evaluation.
     b.context.view_layer.update()
     p=bones[tip]
     arc=(i-wind)/max(1,hold-1)
     target.x+=(.09+.04*sin(pi*arc))*cos(pi/5)
     target.y-=(.09+.04*sin(pi*arc))*sin(pi/5)
     target.z+=.068
     p.location+=p.parent.matrix.to_3x3().inverted()@(target-p.head)
   plant_support(label,tip,drive,coil)
   key(i)
  bake(label,end,tip,wind,hold)
 # Additive motion layers. Values at compression, recoil and settle beats.
 # pitch, yaw, roll, hand lift, knee lift, head lag, tilt, duration
 layers={'idle':(2,4,-2,6,0,-3,2,68),'walk':(3,7,-3,13,4,-3,1,28),
 'run':(8,15,-6,21,11,-7,6,20),'brake':(-8,-12,13,17,7,5,-6,12),
 'dash':(10,15,-10,-24,11,9,6,10),'takeoff':(-11,11,-8,21,26,9,6,12),
 'fall':(4,-12,5,21,16,3,-6,20),'land':(13,5,-4,-21,9,-8,7,11),
 'guard':(7,-17,3,22,0,-5,5,24),'roll':(17,32,-15,-32,19,-7,3,19),
 'airDodge':(11,46,-12,24,26,-3,7,18),'hang':(3,14,6,59,13,4,3,42),
 'recover':(-12,-18,9,53,29,6,8,26),'wall':(3,20,14,34,35,-9,4,17),
 'tech':(22,37,-18,-28,25,9,9,18),'hurt':(-12,13,13,-19,14,12,-12,24),
 'cast':(9,24,-9,23,11,7,6,85),'win':(-7,11,5,19,0,-6,4,54),
 'loss':(11,0,2,-14,0,9,-5,62),'charge':(4,-19,7,-22,4,3,-6,38)}
 layers.update({
  'shock':(-26,18,17,67,34,23,-13,22),'scorch':(-32,-18,-22,48,43,29,15,22),
  'gust':(-15,21,-13,42,29,10,11,25),'skid':(-13,29,24,56,12,14,-18,17),
  'reelHigh':(-23,24,28,-30,20,22,15,19),'reelLow':(26,-19,-28,37,41,-18,12,15),
  'reelHeavy':(-37,31,37,-44,56,29,-19,29),'pivotStop':(11,32,-18,29,25,-11,9,12),
  'tauntLoop':[(8,24,-9,51,8,12,9,64),(21,27,-18,-33,22,-17,11,58),(-12,19,10,69,17,18,-6,83),(-3,-13,-5,18,8,-7,9,92),(19,-28,-17,34,22,17,-8,68)][id]})
 for label,(pitch,yaw,roll,lift,knee,nod,tilt,end) in layers.items():
  start(label)
  cycle=label in ('idle','walk','run','guard','hang','win','loss')
  for phase,weight,lag in ([(0,0,0),(.22,1,.52),(.46,.19,1),(.72,-.68,-.17),(.88,-.39,-.63),(1,0,0)] if cycle else [(0,0,0),(.23,1,.37),(.48,.84,1),(.73,.36,.59),(.9,-.12,.21),(1,0,0)]):
   reset();w=weight*[.88,1.15,.78,.68,1.06][id]
   if id==2:lift+=0 if phase else 11
   if id==3 and phase==0:yaw*=.6
   if id==4 and phase==0:roll-=7
   if label=='reelHeavy' and phase==0:w=.62;lag=.15
   if label=='shock':w*=1 if phase<.4 or phase>.6 else -.72
   if label.startswith('reel') or label=='hurt':lag+=.19*sin(phase*pi*3)
   if label=='run':lag=.85*sin(2*pi*(phase-.13))+.62*lag
   pose('Chest',pitch*w,yaw*w,roll*w)
   pose('Head',nod*lag,-yaw*w*.69,tilt*lag)
   for k,s in [('R',1),('L',-1)]:
    stride=label in ('run','walk')
    pose('Arm'+k,lift*w*s if stride else 0,s*yaw*w*.57,s*lift*w*(.58 if s<0 else 1))
    pose('Elbow'+k,-knee*lag*.63,0,s*lift*lag*.31)
    pose('Thigh'+k,knee*w*s,0,s*knee*w*.42)
    pose('Boot'+k,-knee*w*s,0,-s*knee*w*.42)
   if label.startswith('reel') or label in ('hurt','shock','brake','takeoff','land'):
    hit=[.9,1.18,.84,.7,1.12][id]
    pose('Hip',0,8*w,-6*w,-.088*w*hit,-.095*abs(w)*hit,0)
    bones['Head'].rotation_euler.y+=rad(13*hit*(lag-w))
    for side,sign in [('R',1),('L',-1)]:
     bones['Hand'+side].rotation_euler.x+=rad(22*lag*sign)
     bones['Elbow'+side].rotation_euler.y+=rad(14*(lag-w)*sign)
   key(round(phase*end))
  bake(label,end)
 # Layered secondary performances. Left/right leads mirror in runtime.
 beats={
 'liftGrab':(38,16,-21,36,22,-16),
 'toss':(-22,41,19,61,31,18),
 'tossUp':(-9,16,-8,72,14,26),
 'tossDown':(29,25,-29,-38,37,-24),
 'caught':(-27,-11,23,24,47,-18),
 'wallHit':(-32,19,26,39,54,22),
 'floorHit':(46,-23,-27,-36,56,-27),
 'taunt':[(7,-29,-14,43,12,12),(19,19,-12,51,26,-16),(-11,11,8,64,23,18),(-6,-21,6,29,7,-14),(18,48,-23,55,28,21)][id],
 'salute':[(-6,-15,13,63,10,14),(19,10,-17,53,31,15),(-13,0,0,59,8,21),(-8,32,9,25,14,11),(6,-26,-17,47,21,23)][id],
 'defeat':[(23,9,-18,-23,19,-24),(34,-20,-14,15,29,-19),(15,0,12,-28,32,-21),(22,31,5,-8,14,-17),(31,0,-24,-19,32,-12)][id],
 'impact':(-38,13,-22,31,41,24)}
 for label,(pitch,yaw,roll,lift,knee,look) in beats.items():
  start(label)
  carry=label in ('caught','liftGrab')
  length=60 if label in ('salute','defeat','taunt') else 26 if carry else 20
  for t,q,lag in [(0,0,0),(.17,-.27,-.07),(.42,1,.5),(.59,.87,1),(.78,.64,.8),(1,.66 if carry else 0,.62 if carry else 0)]:
   reset();w=q*[.91,1.09,1,.76,1.04][id]
   if label=='shock':w*=1 if phase<.4 or phase>.6 else -.72
   if label.startswith('reel') or label=='hurt':lag+=.19*sin(phase*pi*3)
   if label=='run':lag=.85*sin(2*pi*(phase-.13))+.62*lag
   pose('Chest',pitch*w,yaw*w,roll*w)
   pose('Head',look*lag,-yaw*w*.68,-roll*lag*.52)
   for k,s in [('R',1),('L',-1)]:
    reach=lift*w*(1 if s==1 or carry or id in (1,2) else -.52)
    pose('Arm'+k,-pitch*w*.5,s*13*w,reach*s,0,.002*reach,.003*reach)
    pose('Elbow'+k,-32*lag,0,s*lift*lag*.23)
    pose('Hand'+k,knee*lag,0,s*15*w,0,0,0,1+.13*w)
    pose('Thigh'+k,s*knee*w,0,s*knee*w*.48)
    pose('Boot'+k,-s*knee*w*.7,0,-s*knee*w*.48)
   if label in ('chin','rib','ankle','braceHit'):
    weight=[1,.83,1.16,.76,.87][id]
    down={'chin':-.06,'rib':.115,'ankle':.18,'braceHit':.085}[label]
    pose('Hip',0,-yaw*.31*w,roll*.31*w,-.13*w*weight,-down*w,0)
    bones['Head'].rotation_euler.x+=rad((delay-w)*(19 if label=='chin' else -11))
    bones['BootL'].location.x+=.12*w*weight
   key(round(t*length))
  bake(label,length)
 # Directed performances. Each tuple specifies spine, shoulder line, leading
 # and trailing hand, step height and gaze at the accent.
 signatures={
 'rescue':[(22,-32,-27,65,-51,44,-18),(-24,25,-13,81,57,27,19),(-15,4,8,86,86,35,13),(-6,35,-12,38,-39,52,14),(26,-23,-21,72,-48,36,-11)],
 'celebrate':[(6,-28,-14,79,-32,17,16),(21,7,6,81,81,9,-22),(-18,16,11,75,66,21,17),(-9,32,-5,18,-13,3,14),(12,-38,-15,68,-37,18,23)],
 'stumble':[(21,32,27,-38,33,22,-19),(35,14,15,-33,-35,26,-25),(14,-41,32,67,-18,39,-15),(17,23,-14,31,21,16,-12),(33,28,-19,-24,44,33,-18)],
 'surfrun':[(18,17,-13,-29,41,0,-11),(11,24,-8,42,-26,0,-10),(-5,12,7,54,61,0,5),(3,7,-4,-18,15,0,-4),(23,-14,-12,-43,22,0,-14)],
 'spring':[(15,-27,-19,47,-42,43,-9),(25,19,-9,39,25,21,-12),(-18,13,14,73,63,39,14),(-4,24,9,19,-24,28,9),(23,-23,-17,65,-32,36,-5)]}
 for label,poses in signatures.items():
  start(label)
  pitch,yaw,roll,lead,trail,knee,gaze=poses[id]
  loop=label=='surfrun';win=label=='celebrate'
  length=72 if win else 20 if loop else 26
  keys=[(0,.53,.4),(.22,1,.65),(.5,.53,.4),(.78,.13,.2),(1,.53,.4)] if loop else [(0,0,0),(.14,-.32,0),(.32,1,.49),(.47,.86,1),(.68,.64,.82),(.84,.83,.71),(1,.72,.78)] if win else [(0,0,0),(.14,-.18,0),(.35,1,.48),(.56,.74,1),(.84,.28,.45),(1,0,0)]
  for t,w,lag in keys:
   reset()
   pose('Chest',pitch*w,yaw*w,roll*w)
   pose('Head',gaze*lag,-yaw*w*.63,-roll*lag*.6)
   for k,s in [('R',1),('L',-1)]:
    swing=(lead if s>0 else trail)*w
    pose('Arm'+k,-pitch*lag*.54,s*yaw*w*.47,s*swing,0,.002*swing,.08*w)
    pose('Elbow'+k,-24*lag,0,s*.31*swing)
    pose('Hand'+k,14*lag,0,s*19*w,0,0,0,1+.09*w)
    pose('Thigh'+k,s*knee*w,0,s*knee*w*.44)
    pose('Boot'+k,-s*knee*w,0,-s*knee*w*.44)
   if label in ('chin','rib','ankle','braceHit'):
    weight=[1,.83,1.16,.76,.87][id]
    down={'chin':-.06,'rib':.115,'ankle':.18,'braceHit':.085}[label]
    pose('Hip',0,-yaw*.31*w,roll*.31*w,-.13*w*weight,-down*w,0)
    bones['Head'].rotation_euler.x+=rad((delay-w)*(19 if label=='chin' else -11))
    bones['BootL'].location.x+=.12*w*weight
   key(round(t*length))
  bake(label,length)
 # Acting passes. Rotation tuples are chest pitch, turn, bank, front and rear lift, head pitch.
 acting={
 'plant':(13,[(19,-26,-12,35,-33,-12),(24,25,-9,-13,38,-9),(-14,-16,15,51,37,9),(7,15,10,14,-8,-6),(26,-28,-11,36,-32,-12)]),
 'rib':(15,[(23,21,9,-12,23,8),(28,17,-6,22,13,13),(17,-23,19,45,17,15),(16,-14,5,16,9,5),(26,12,-15,-23,21,17)]),
 'chin':(16,[(-18,28,10,41,18,16),(-24,-27,16,12,27,24),(-19,23,-19,17,38,17),(-13,-15,8,9,24,9),(-26,18,22,35,9,20)]),
 'ankle':(15,[(13,12,21,39,22,-10),(18,-17,13,12,42,-6),(7,-12,-17,32,51,-12),(11,-18,19,9,27,-5),(19,16,-18,31,24,-11)]),
 'duelCall':(84,[(9,-27,-11,46,-27,-8),(24,21,-12,58,41,-18),(-11,26,13,74,26,12),(-5,-25,7,24,-13,5),(19,-29,-18,54,23,-6)]),
 'podium':(108,[(-6,28,-11,87,-24,8),(15,-9,-6,77,82,-17),(-17,21,14,79,57,16),(-9,-27,4,29,-17,8),(14,34,-18,67,-37,-12)])}
 # One counter-gesture per opponent. The torso follows their approach and the eyes lead the hands.
 for foe in range(5):
  if foe==id:continue
  profiles=acting['duelCall'][1].copy()
  q=profiles[id]
  response=[(3,-19,9,-31,39,-3),(-12,12,8,9,33,7),(-8,17,-6,15,-9,14),(9,-16,-12,-24,18,-10),(-7,9,12,22,19,-3)][foe]
  profiles[id]=tuple(a+b for a,b in zip(q,response))
  acting['rival'+str(foe)]=(84,profiles)
 acting.update({
 'arrival':(44,[(25,-39,-19,-36,35,-18),(33,17,-10,56,54,-22),(-15,31,13,73,68,8),(7,-27,5,27,-22,7),(26,37,17,51,-38,-15)]),
 'ledgeVault':(21,[(16,-26,-18,39,-37,-7),(31,-14,-9,32,51,-12),(-7,25,15,66,17,9),(5,19,6,-17,32,-8),(17,-32,-16,38,-25,6)]),
 'braceHit':(17,[(11,-24,-10,19,42,-8),(18,15,-6,22,37,-13),(-5,14,9,52,16,8),(7,-19,-4,18,32,-9),(13,24,-15,41,12,-6)]),
 'follow':(18,[(13,-32,-17,-39,28,-9),(24,16,-8,23,39,-14),(-12,24,8,72,56,7),(7,-22,8,21,-13,-5),(20,31,-19,42,-31,-12)])})
 for label,(length,profiles) in acting.items():
  start(label);pitch,yaw,roll,front,back,look=profiles[id]
  win=label=='podium';rival=label.startswith('rival');show=win or label=='duelCall' or rival
  beats=[(0,0,0),(.12,-.25,.1),(.29,1,.45),(.43,.83,1),(.6,.56,.57),(.79,1,.89),(1,.89 if win else 0,.8 if win else 0)] if show else [(0,0,0),(.14,1,.45),(.31,.87,1),(.66,.24,.44),(.86,-.11,.03),(1,0,0)]
  if label in ('chin','rib','ankle','braceHit'):
   # The first sample is held through hit-stop. Lead with compression, then whip the head.
   beats=[(0,.64,.13),(.14,1,.55),(.32,.72,1),(.55,.34,.61),(.79,-.12,.08),(1,0,0)]
  if label=='arrival':beats=[(0,.58,.19),(.18,.92,.67),(.38,.68,1),(.6,1,.72),(.74,1.07,1),(.88,-.11,.25),(1,0,0)]
  if rival:
   foe=int(label[-1])
   beats=[(0,0,0),(.08,.09,.23),(.15,-.16,.34),(.28+.024*foe,1,.65),(.51,.72,1),(.68,.91,.7),(.85,.56,.65),(1,0,0)]
  for t,w,delay in beats:
   reset()
   pose('Chest',pitch*w,yaw*w,roll*w,0,-.067*abs(w),.04*w)
   pose('Head',look*delay,-yaw*.7*delay,-roll*.64*delay)
   for k,sign,lift in [('R',1,front),('L',-1,back)]:
    swing=lift*(w if sign>0 else delay)
    pose('Arm'+k,-.29*pitch*w,sign*17*w,sign*swing,0,.001*swing,.08*w)
    pose('Elbow'+k,-22*delay,0,sign*.22*swing)
    pose('Hand'+k,18*delay,0,-sign*11*w,0,0,0,1+.12*delay)
    bend=(33 if label=='ankle' and k=='R' else 12 if label=='plant' else 6)*w
    pose('Thigh'+k,sign*bend,0,sign*bend*.39)
    pose('Boot'+k,-sign*bend,0,-sign*bend*.39)
   if label in ('chin','rib','ankle','braceHit'):
    weight=[1,.83,1.16,.76,.87][id]
    down={'chin':-.06,'rib':.115,'ankle':.18,'braceHit':.085}[label]
    pose('Hip',0,-yaw*.31*w,roll*.31*w,-.13*w*weight,-down*w,0)
    bones['Head'].rotation_euler.x+=rad((delay-w)*(19 if label=='chin' else -11))
    bones['BootL'].location.x+=.12*w*weight
   key(round(t*length))
  bake(label,length)
 # Cyclic weight shifts. Counter-rotate the neck and delay the trailing wrist.
 for label in ['signatureWalk','readyBreath']:
  start(label)
  step=label=='signatureWalk'
  length=32 if step else 80
  amplitude=[.92,1.23,.73,.54,1.12][id]
  for j in range(9):
   reset();t=j*pi/4;wave=sin(t);load=cos(2*t) if step else sin(t-.34)
   weight=amplitude*(1 if step else .47)
   turn=weight*wave*[9,12,6,5,14][id]
   pose('Chest',weight*(4+3*load),turn,weight*wave*5,weight*.034*wave,weight*.026*load,0)
   pose('Head',-weight*3*sin(t-.38),-turn*.75,-weight*3*sin(t-.24))
   for side,sign in [('L',-1),('R',1)]:
    drive=sign*wave*weight;drag=sign*sin(t-.44)*weight
    pose('Arm'+side,drive*(24 if step else 7),turn*.34,sign*weight*(3+4*load),0,.034*weight*load,0)
    pose('Elbow'+side,drag*10,0,sign*drag*6)
    pose('Hand'+side,drag*6,0,-sign*drag*8)
   if step:
    bones['Chest'].rotation_euler.x+=rad([6,9,2,3,8][id]*load)
    bones['Head'].location.z+=.026*sin(2*t-.56)*weight
   key(round(length*j/8))
  bake(label,length)
 # 3.2 s, 60fps. Close-up, gather, anticipation, release, follow-through.
 # frames, body roll, yaw, lead arm, rear arm, knee, head, forward
 scores=[
 [(0,0,0,0,0,0,0,0),(20,-11,23,-34,-25,12,13,-.16),(43,9,-20,32,15,37,-8,.08),(72,15,8,64,67,18,-17,-.05),(91,19,28,-31,30,33,-21,-.2),(106,-23,-39,38,-44,24,11,.39),(134,-12,-22,27,-19,12,6,.19),(176,3,7,5,5,0,0,0)],
 [(0,0,0,0,0,0,0,0),(15,-8,-19,-25,12,12,7,0),(40,-16,17,-47,-49,20,11,.1),(67,14,-14,56,56,39,-21,-.13),(99,21,16,85,84,43,-14,-.16),(111,-31,-6,-43,-44,19,19,.36),(135,-17,0,-26,-24,10,11,.22),(173,7,0,14,13,0,-8,0)],
 [(0,0,0,0,0,0,0,0),(22,-12,-6,28,30,17,7,0),(52,6,19,7,6,41,-7,0),(80,12,-9,87,22,30,-17,-.12),(103,19,17,102,6,34,-21,-.16),(119,-17,-29,-11,33,23,8,.22),(151,-4,-18,5,14,12,3,.07)],
 [(0,0,0,0,0,0,0,0),(23,4,-22,26,-11,8,3,0),(47,7,31,-13,40,14,-5,-.08),(72,5,-12,37,36,10,-9,0),(94,11,0,57,55,15,-13,-.13),(108,-14,0,9,8,16,8,.29),(144,-6,0,22,21,8,3,.16)],
 [(0,0,0,0,0,0,0,0),(20,-8,32,-37,-14,19,12,.1),(46,15,-29,41,-15,32,-9,-.08),(72,24,32,-51,5,44,-23,-.17),(96,9,67,-63,-71,53,-20,-.29),(113,-32,-33,21,-63,40,16,.43),(151,-13,-12,-12,-39,17,5,.23)]]
 # A second beat across the release and hero-specific recovery poses.
 scores[id].insert(-1, (126 if id==0 else 121,*[(17,39,51,-32,35,-17,.16),(-22,-25,45,43,41,21,.29),(-16,12,72,68,26,14,.14),(15,14,43,34,24,-16,.21),(-32,48,61,-29,37,17,.32)][id]))
 scores[id].sort()
 start('ultimate')
 for frame,roll,yaw,lead,rear,knee,head,x in scores[id]+[(192,0,0,0,0,0,0,0)]:
  reset();pose('Hip',0,0,0,x,-abs(x)*.27,0)
  pose('Chest',0,yaw,roll);pose('Head',head,-yaw*.76,-roll*.56)
  for k,s,lift in [('R',1,lead),('L',-1,rear)]:
   pose('Arm'+k,-.27*knee,12*s,s*lift,0,.003*lift,.002*knee)
   pose('Elbow'+k,-knee*.58,0,s*lift*.15)
   pose('Hand'+k,knee*.53,0,-s*lift*.32,0,0,0,1+knee*.006)
   pose('Thigh'+k,s*knee,0,s*abs(x)*23)
   pose('Boot'+k,-s*knee*.56,0,-s*abs(x)*12)
  # A secondary arc carries the off-hand and gaze through the release.
  release=sin(pi*max(0,min(1,(frame-70)/87)))
  gather=sin(pi*min(1,frame/90))
  bones['Head'].rotation_euler.x+=rad([9,13,-7,6,11][id]*(gather-release))
  bones['Chest'].rotation_euler.z+=rad([12,-15,19,-8,23][id]*release)
  bones['ElbowL'].rotation_euler.x+=rad([-23,28,-35,19,26][id]*release)
  bones['HandR'].location.z+=[.15,.21,.07,.18,.11][id]*gather
  # Character-specific pose accents at the cut and the release.
  reach=sin(pi*max(0,min(1,(frame-88)/62)))
  bones['Chest'].location.z+=[.04,-.12,.27,.08,-.07][id]*gather
  bones['Head'].rotation_euler.z+=rad([12,-6,-14,10,6][id]*(gather-reach))
  for k,sg in [('R',1),('L',-1)]:
   bones['Arm'+k].rotation_euler.y+=rad(sg*[17,28,39,-21,31][id]*reach)
   bones['Hand'+k].location.x+=sg*[.09,.12,.18,.05,.12][id]*reach
  key(frame)
 bake('ultimate',192)
 # Local orthographic shot relative to the midpoint between both fighters.
 cam=b.data.objects.new('Finisher camera',b.data.cameras.new('Cinematic'))
 scene.collection.objects.link(cam);scene.camera=cam;cam.data.type='ORTHO'
 for frame,x,z,scale in [(0,0,0,16),(27,-.42,.4,12),(78,[-.55,-.33,-.18,-.45,-.26][id],[.48,.22,1.16,.51,.71][id],[9,10,11,9.6,10.7][id]),([106,111,119,108,113][id],.04,.1,12.8),(136,.21,.24,17.4),(192,0,0,16)]:
  cam.location=(x,-40,z+2.5);cam.rotation_euler=(pi/2,0,0);cam.data.ortho_scale=scale
  cam.keyframe_insert(data_path="location",frame=frame+1)
  cam.data.keyframe_insert(data_path="ortho_scale",frame=frame+1)
 path=[]
 for frame in range(193):
  scene.frame_set(frame+1)
  path.append([round(cam.location.x,4),round(cam.location.z-2.5,4),round(cam.data.ortho_scale/2,4)])
 cameras.append(path)
 for label,frames in {
  'awaken':[(0,36,-23,-10,0),(12,34,-8,-14,5),(27,16,6,22,18),(46,0,0,0,0)],
  'ascend':[(0,0,0,0,0),(12,21,-14,-24,18),(18,-19,17,81,10),(37,-7,8,48,4),(54,0,0,0,0)],
  'glide':[(0,9,6,53,12),(17,14,3,67,20),(34,9,6,53,12)],
  'unseal':[(0,0,0,0,0),(13,19,-8,23,17),(21,12,5,48,15),(32,-14,17,66,2),(44,0,0,0,0)]}.items():
  start(label)
  for frame,lean,look,reach,knee in frames:
   reset();pose('Chest',lean,reach*(id-2)*.07,0);pose('Head',look-lean*.4,0,look*.34)
   for k,side in [('L',-1),('R',1)]:
    pose('Arm'+k,-reach*.55,0,side*reach*(.86+id*.045));pose('Elbow'+k,-knee,0,0)
    pose('Thigh'+k,knee*side,0,0);pose('Boot'+k,-knee*.55*side,0,0)
   key(frame)
  bake(label,frames[-1][0])
 for label in ['wallRun','vaultLand','skyGuard']:
  start(label)
  for frame in [0,5,10,15,20,25,30]:
   reset();phase=frame*pi/15;stride=sin(phase);lift=sin(phase*.5)
   pose('Chest',12+stride*5 if label=='wallRun' else 23*lift,7*stride,0)
   pose('Head',-12 if label=='wallRun' else -9*lift,-6*stride,0)
   for k,s in [('R',1),('L',-1)]:
    knee=(24+42*s*stride) if label=='wallRun' else (32+s*14)*lift
    pose('Thigh'+k,knee,0,0);pose('Boot'+k,-knee*.66)
    pose('Arm'+k,(-41-35*s*stride) if label=='wallRun' else -lift*26,0,s*(14+lift*(51 if label=='skyGuard' else 21)))
    pose('Elbow'+k,-32*lift)
   key(frame)
  bake(label,30)
 # Additional action arcs. Angles are additive over the procedural stance.
 # lean, yaw, open arm, elbow flex, knee, stride, head tilt, hand spread
 arcs={
 'burstStart':(24,-24,-31,46,25,33,-13,13),
 'brakeHard':(-31,32,53,18,36,-29,18,9),
 'toeOff':(14,-13,-25,30,48,26,-16,18),
 'doubleRise':(-17,39,74,22,60,33,-19,23),
 'apex':(-9,14,51,16,24,-14,12,16),
 'diveFast':(29,-8,-13,19,18,-25,14,-12),
 'airBank':(21,39,42,27,36,31,-8,21),
 'touchSoft':(16,11,32,27,31,8,16,11),
 'touchHeavy':(32,-26,45,41,54,22,21,23),
 'slipBack':(-23,42,34,44,37,-27,12,12),
 'shieldSnap':(22,-22,33,64,27,17,18,6),
 'shieldBreak':(-33,8,81,16,27,20,-29,32),
 'wakeRoll':(27,58,34,40,44,32,-23,24),
 'edgeKick':(-14,45,53,20,60,44,-21,18),
 'shockHigh':(-25,26,48,26,16,17,-36,22),
 'shockBody':(32,-35,13,58,38,18,22,8),
 'shockLow':(12,27,64,29,56,-31,14,21),
 'spinOut':(-37,66,71,23,44,-37,-25,26),
 'chargeStep':(17,-34,17,56,25,31,-16,7),
 'airBreak':(14,58,33,65,55,-34,-15,13)}
 for label,(lean,yaw,openArm,elbow,knee,stride,nod,spread) in arcs.items():
  start(label)
  force=[.92,1.13,.87,.78,1.04][id]
  react=label.startswith('shock') or label in ('spinOut','shieldBreak','touchHeavy','touchSoft','shieldSnap')
  hold=label in ('apex','diveFast','airBank','chargeStep')
  keys=[(0,.78,.06),(4,1,.82),(9,.58,1),(14,.19,.32),(21,0,0)] if react else [(0,0,0),(4,-.16,.12),(8,1,.56),(13,.75,1),(18,.21,.43),(23,0,0)]
  if hold:keys=[(0,.25,.19),(5,.78,.35),(11,1,.84),(18,.8,1),(24,.32,.5)]
  for frame,u,v in keys:
   reset()
   a=u*force;follow=v*force
   turn=yaw*a;scale=[.93,1.14,1.04,.94,1.09][id]
   pose('Chest',a*lean,turn,-a*lean*.38,0,-.0011*knee*a,0)
   pose('Head',nod*follow,-turn*.56,-lean*.25*follow,0,-.024*follow,0)
   for k,s in [('R',1),('L',-1)]:
    swing=stride*s*a
    pose('Arm'+k,-elbow*.52*a+swing*.58,s*spread*follow,s*openArm*a*scale,0,.022*follow,0)
    pose('Elbow'+k,-elbow*(a*.63+follow*.37),0,s*spread*.45*follow)
    pose('Hand'+k,elbow*.27*follow,0,-s*openArm*.27*follow,0,0,0,1+.053*follow)
    leg=knee*.46*a+swing
    pose('Thigh'+k,leg,0,s*knee*.27*a)
    pose('Boot'+k,-leg*.74,0,-s*knee*.23*a,0,.001*knee*follow,0)
   reaction_beats(label,a,follow)
   if react:
    # Late wrist snap and a receding chin distinguish the impact zones.
    side=-1 if label=='shockLow' else 1
    bones['Head'].rotation_euler.x+=rad(side*8*(follow-a))
    bones['Chest'].location.z-=.043*abs(a)
    for k,sg in [('L',-1),('R',1)]:
     bones['Hand'+k].rotation_euler.z+=rad(23*sg*(follow-a))
     bones['Elbow'+k].rotation_euler.y+=rad(9*sg*follow)
   key(frame)
  bake(label,keys[-1][0])
 anim.action=b.data.actions[name.upper()+' • ultimate'];scene.frame_set(1);scene.frame_end=193
 b.context.preferences.filepaths.save_version=0
 if id<2 or not os.getenv("LEADS_ONLY"):b.ops.wm.save_as_mainfile(filepath=str(root/'art'/f'{name}-motion.blend'))
(root/'src'/'baked.ts').write_text('// Blender output. Regenerate with art/motion.py\nexport const joints='+json.dumps(joints)+';\nexport const bank:Record<string,[number,number,number[][]]>[]=JSON.parse(\''+json.dumps(tracks,separators=(',',':'))+'\');\n')

(root/"src"/"shots.json").write_text(json.dumps(cameras,separators=(",",":"))+"\n")
