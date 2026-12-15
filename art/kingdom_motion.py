"""Bake motion for the prologue, flight, rescue, and bound Fury into the rig's local axes."""
import bpy as b,json
from pathlib import Path
from math import radians as rad
root=Path.cwd()
joints="Hip Chest Head ArmR ElbowR HandR ArmL ElbowL HandL ThighR BootR ThighL BootL".split()
out=[]
for hero in ['volt','fury']:
    b.ops.wm.open_mainfile(filepath=str(root/'art'/f'{hero}.blend'))
    scene=b.context.scene
    scene.render.fps=60
    arm=b.data.objects['VoltRig']
    clips={}
    out.append(clips)
    for name,keys in {
        'breakChains':[(0,25,0,45,-14),(19,34,-12,14,-22),(28,-18,7,83,15),(37,-10,12,61,9),(62,7,-19,12,-9),(88,0,0,0,0)],
        'brace':[(0,0,0,0,0),(2,13,-9,-17,-19),(6,-11,15,42,8),(14,0,0,0,0)],
        'stoneLand':[(0,-7,2,23,7),(3,23,13,-9,-24),(7,8,6,22,-9),(12,0,0,0,0)],
        'listen':[(0,0,0,0,0),(20,-9,-17,9,3),(41,-5,-15,7,1),(55,3,8,-3,-3),(72,0,0,0,0)],
        'wakeStorm':[(0,34,8,-12,-19),(29,28,0,-20,-17),(46,12,-16,21,-11),(57,18,11,28,-16),(93,-10,-7,42,2),(113,-16,4,-8,6),(141,0,0,0,0)],
        'windRider':[(0,-9,9,36,14),(14,-16,1,53,26),(25,-6,-12,30,23),(39,-3,-5,9,17),(50,-9,9,36,14)],
        'tether':[(0,7,0,29,12),(22,23,10,8,-3),(37,-14,-7,54,10),(43,-8,-11,62,11),(68,7,0,29,12)],
        'together':[(0,10,0,-12,-9),(17,-22,10,48,0),(34,3,1,35,4),(52,9,-8,-11,2),(72,0,0,0,0)]
    }.items():
        action=b.data.actions.new(name);arm.animation_data_create().action=action
        for frame,head,turn,spread,lean in keys:
            def setrot(k,x=0,y=0,z=0):
                p=arm.pose.bones[k];p.rotation_mode='XYZ';p.rotation_euler=tuple(map(rad,(x,y,z)));p.keyframe_insert('rotation_euler',frame=frame+1,group=k)
            for k in joints:setrot(k)
            if hero=='fury':
                turn*=-1.27
                spread*=1.14
                lean*=.82
            setrot('Head',head,-turn*.4,turn)
            setrot('Chest',lean,0,turn*.3)
            for side,sgn in [('R',1),('L',-1)]:
                setrot('Arm'+side,-lean*.7,sgn*(spread*.73+sgn*turn),-sgn*spread*.36)
                setrot('Elbow'+side,head*.66,sgn*turn,-sgn*lean*.71)
                setrot('Hand'+side,-head*.63,0,sgn*spread*.33)
                bend=max(0,-lean) if name in ('stoneLand','brace','breakChains') else 0
                setrot('Thigh'+side,lean*(1+sgn*.56)-bend*.36,sgn*spread*.14,0)
            hip=arm.pose.bones['Hip']
            hip.location.z=-bend*.009
            hip.keyframe_insert('location',frame=frame+1,group='Hip')
            for side in ['R','L']:
                setrot('Boot'+side,lean*.68,0,0)
        rows=[]
        for i in range(keys[-1][0]+1):
            scene.frame_set(i+1)
            rows.append([a for k in joints for a in [0,0,round(1000*arm.pose.bones[k].location.z) if k=="Hip" else 0,*[round(1000*x) for x in arm.pose.bones[k].rotation_euler],1000]])
        clips[name]=[0,0,rows]
exec((root/'art/kingdom_strikes.py').read_text())
(root/'src/kingdom/clips.json').write_text(json.dumps(out,separators=(',',':')))
