"""Story-only performance pass. Retarget the existing authored actions on the
actual Blender armatures, then resample the solved contact joint at 60 Hz."""
from math import pi, cos, sin
from mathutils import Vector
# Source action, striking limb (Volt/Fury), contact frame, arc rise, shoulder lead,
# body compression, drive. These are offsets on the source, not rig rest poses.
beats=[
 ('jab','RR',4,.07,10,.045,.06),('cross','LL',5,.16,-16,.08,.14),
 ('finish','RR',6,.29,18,.13,.24),('upper','RR',4,.67,14,.21,.17),
 ('air','BR',4,.12,16,.02,.14),('meteor','RR',5,-.49,19,.05,.23),
 ('surge','RR',5,.2,22,.14,.32),('riposte','LR',4,.33,-20,.14,.26),
 ('linkSky','BL',5,.47,21,.09,.17),('linkFloor','BR',6,-.28,-19,.18,.21),
 ('linkRush','RR',6,.21,26,.17,.28),('linkPulse','LR',5,.1,-24,.09,.18),
 ('quake','LR',8,-.44,-18,.22,.16),('smash','RR',5,.31,28,.2,.28),
 ('airEnd','RR',7,-.34,23,.04,.24),('heel','BR',5,.29,15,.06,.17)]
for actor,hero in enumerate(['volt','fury']):
    b.ops.wm.open_mainfile(filepath=str(root/'art'/f'{hero}-motion.blend'))
    scene=b.context.scene
    arm=b.data.objects['VoltRig']
    bones=arm.pose.bones
    for label,hands,start,rise,lead,compress,drive in beats:
        # Sample the source before changing actions. Recover exact active frames
        # from the duel animation timing, including Fury's slower wind-up.
        src=b.data.actions[hero.upper()+' • '+label]
        arm.animation_data.action=src
        limb=hands[actor]
        tip='BootR' if limb=='B' else 'Hand'+limb
        end=round(src.frame_range.y)-1
        if actor:
            start+=dict(jab=1,cross=2,finish=4,upper=3,air=2,meteor=2,surge=3,
                        riposte=1,linkSky=2,linkFloor=2,linkRush=2,linkPulse=2,
                        quake=2,smash=4,airEnd=5,heel=2)[label]
        elif label in ('cross','linkSky','linkRush','linkPulse','linkFloor','quake','airEnd'):
            start-=1
        hold=(3 if label in ('jab','cross') else 5 if label in ('surge','riposte','quake','smash','meteor','airEnd','linkSky') else 4)
        if actor and label in ('finish','smash','airEnd'):hold+=2
        impact=start+hold-1
        frames=sorted(set([0,max(1,start-3),start-1,start, start+hold//2,impact,impact+2,impact+5,end-2,end]))
        poses=[];targets={}
        for frame in frames:
            scene.frame_set(frame+1)
            targets[frame]=bones[tip].head.copy()
            poses.append({k:(bones[k].location.copy(),bones[k].rotation_euler.copy(),bones[k].scale.copy()) for k in joints})
        act=b.data.actions.new(hero+' / '+label)
        arm.animation_data.action=act
        for frame,pose in zip(frames,poses):
            for k,(loc,rot,scale) in pose.items():
                p=bones[k];p.rotation_mode="XYZ";p.location=loc;p.rotation_euler=rot;p.scale=scale
            anticipation=sin(pi*frame/start) if frame<start else 0
            release=min(1,max(0,(frame-start+1)/2))*max(0,1-max(0,frame-impact)/(end-impact))
            follow=sin(pi*(frame-impact)/(end-impact)) if frame>impact else 0
            force=1.32 if actor else .86
            turn=rad(lead*(anticipation-release*.53+.33*follow)*force)
            hip=bones['Hip']
            hip.location.x+=drive*(release-anticipation*.64)
            hip.location.z-=compress*anticipation*force
            hip.rotation_euler.z+=turn*.42
            bones['Chest'].rotation_euler.z+=turn
            bones['Chest'].rotation_euler.y+=rad(force*(13*release-9*anticipation-7*follow))
            bones['Head'].rotation_euler.z-=turn*.73
            bones['Head'].rotation_euler.y+=rad(6*anticipation-9*release+11*follow)
            off='L' if limb!='L' else 'R'
            bones['Arm'+off].rotation_euler.x+=rad((32 if actor else -27)*anticipation+16*follow)
            bones['Elbow'+off].rotation_euler.z-=turn*1.4
            if label not in ('air','meteor','linkSky','airEnd'):
                bones['BootL'].location.x-=drive*(release-anticipation*.64)
                bones['BootL'].location.z+=compress*anticipation*force
            if start<=frame<=impact:
                phase=(frame-start)/(hold-1)
                b.context.view_layer.update()
                p=bones[tip]
                delta=Vector((drive*cos(pi/5),-drive*sin(pi/5),rise*(phase-.32)))
                goal=targets[frame]+delta
                # Preserve hand and boot projection after rotating the chest.
                chain=['ThighR','BootR'] if limb=='B' else ['Arm'+limb,'Elbow'+limb,tip]
                for n,f in zip(chain,[.32,1] if limb=='B' else [.13,.56,1]):
                    q=bones[n]
                    q.location+=q.parent.matrix.to_3x3().inverted()@((goal-p.head)*f)
                    b.context.view_layer.update()
            for k in joints:
                for field in ['location','rotation_euler','scale']:
                    bones[k].keyframe_insert(field,frame=frame+1,group=k)
        rows=[]
        for frame in range(end+1):
            scene.frame_set(frame+1)
            row=[]
            for k in joints:
                p=bones[k];row.extend(round(v*1000) for v in (*p.location,*p.rotation_euler,p.scale.x))
            pos=bones[tip].head
            row.extend([round((pos.x*cos(pi/5)-pos.y*sin(pi/5))*1000),round(pos.z*1000)])
            rows.append(row)
        print(hero,label,start,hold,rows[start][-2:])
        out[actor][label]=[start,hold,rows]
