"""Additional 60 Hz combat beats, evaluated in the motion.py armature context."""
def strike_beats(wind,hold,end):
    # The limbs release ahead of the torso. Only the last two preparation
    # frames change reach. Startup, active windows and recovery stay fixed.
    keys=[(0,0,0,0),(wind-2,0,1,0),(wind-1,.38,.43,-.7),
          (wind,1,0,0),(wind+hold-1,1,0,.45),
          (wind+hold+2,.64,0,1),(end-3,.04,.11,.23),(end,0,0,0)]
    if wind>=6:keys.insert(1,(wind-4,0,.64 if fury else .47,-.12))
    keys[keys.index((wind-1,.38,.43,-.7))]=(wind-1,[.61,.53,.65,.56,.58][id],.26,-.49)
    for offset in range(1,hold-1):keys.append((wind+offset,1,0,.45*offset/(hold-1)))
    keys.append((wind+hold+4,[.26,.51,.31,.22,.47][id],0,.83 if fury else .48))
    return sorted(keys)

def accent(label,coil,drive,drag,lead,rear):
    rising=label in ('rise','vault','upper','linkSky')
    downward=label in ('quake','crush','meteor','plunge','linkFloor')
    sweeping=label in ('sweep','heel','pivot','lowCross','air','backAir')
    hip,chest,head=[bones[k] for k in ('Hip','Chest','Head')]
    hand=bones['Hand'+rear]
    if id==2:
        # Scissor kick and a wide wing-side counterbalance.
        hip.location.z+=.105*drive-.044*coil
        chest.rotation_euler.x+=rad(lead*12*(drive-drag))
        bones['Arm'+rear].rotation_euler.y+=rad(lead*(34*drive-21*drag))
        bones['ThighL'].rotation_euler.x+=rad(32*drive-17*coil)
        hand.location.z+=.16*drag
    elif id==3:
        # A compact palm thrust, raised opposite hand, anchored torso.
        hip.location.x*=.74
        chest.rotation_euler.z*=.72
        hand.location.z+=.23*coil+.16*drive
        bones['Elbow'+rear].rotation_euler.x-=rad(23*drive-14*drag)
        bones['Hand'+rear].rotation_euler.z+=rad(lead*(28*coil-15*drive))
    elif id==4:
        # Low stance with a delayed shoulder roll after ignition.
        hip.location.z-=.055*coil+.06*drag
        chest.rotation_euler.y+=rad(7*drive-13*coil)
        chest.rotation_euler.z+=rad(lead*(18*coil-11*drag))
        bones['Arm'+rear].rotation_euler.x-=rad(31*coil-16*drag)
        hand.location.z+=.14*drive
    elif fury:
        # Compress under the fist and finish with a delayed head rebound.
        hip.location.z+=.066*drive-.044*coil-.067*drag
        chest.rotation_euler.y+=rad(9*drag-6*coil)
        head.rotation_euler.y+=rad(-6*drag+8*coil)
        bones['Arm'+rear].rotation_euler.x+=rad(-19*coil+17*drag)
        hand.location.z+=.17*coil-.079*drag
    else:
        # A runner's counter-swing, with the guard already returning on release.
        chest.rotation_euler.z+=rad(lead*(8*coil-5*drag))
        bones['Arm'+rear].rotation_euler.y+=rad(lead*(17*drive-13*drag))
        hand.location.z+=.11*drive+.09*drag
        head.rotation_euler.z-=rad(lead*5*coil)
    # Reduce neck twist before the final tracking solve.
    head.rotation_euler.z-=.83*(hip.rotation_euler.z+chest.rotation_euler.z+head.rotation_euler.z)
    head.rotation_euler.y-=.67*(hip.rotation_euler.y+chest.rotation_euler.y+head.rotation_euler.y)
    if fury:
        hip.location.z=max(-.19,hip.location.z)
        chest.rotation_euler.y=rad(30)*math.tanh(chest.rotation_euler.y/rad(38))
    if rising:
        hip.location.z+=.094*drive-.061*coil
        chest.rotation_euler.y-=rad(12*drive)
    elif downward:
        chest.rotation_euler.y+=rad(13*drive-11*coil)
        hip.location.z-=.068*drive
    elif sweeping:
        hip.rotation_euler.z+=rad(lead*(10*coil-12*drive))
        head.rotation_euler.z+=rad(lead*11*drive)

def reaction_beats(label,a,follow):
    if label not in ('shockHigh','shockBody','shockLow','spinOut','shieldSnap','touchHeavy','touchSoft','brakeHard','edgeKick','airBreak','burstStart'):return
    high=label=='shockHigh'
    low=label in ('shockLow','touchHeavy','brakeHard')
    swing=follow-a
    if id>1:
        bones['Chest'].rotation_euler.z+=rad([0,0,18,-7,13][id]*swing)
        bones['Head'].rotation_euler.z-=rad([0,0,12,-4,9][id]*swing)
        bones['ArmL'].rotation_euler.y+=rad([0,0,23,8,-16][id]*a)
    weight=[.89,1.23,.74,.63,1.14][id]
    bones['Chest'].rotation_euler.y+=rad(weight*((-12 if high else 10 if low else 5)*a-5*follow))
    bones['Head'].rotation_euler.y+=rad((13 if high else -9)*swing)
    for suffix,sign in [('L',-1),('R',1)]:
        bones['Arm'+suffix].rotation_euler.x+=rad((15+sign*7)*swing*weight)
        bones['Elbow'+suffix].rotation_euler.x-=rad(14*follow)
        bones['Hand'+suffix].rotation_euler.y+=rad(sign*13*swing)
        if low:bones['Thigh'+suffix].rotation_euler.x+=rad(sign*9*a*weight)

def plant_support(label,tip,drive,coil):
    # Keep eyes on the opponent even when shoulder roll and yaw combine.
    # Match orientations in armature space, not by subtracting Euler angles.
    from mathutils import Euler
    b.context.view_layer.update()
    head=bones['Head']
    aim=Euler((rad(-4+3*coil),rad(6*drive-4*coil),rad(6*drive-4*coil))).to_matrix()
    local=head.parent.matrix.to_3x3().inverted()@aim
    head.rotation_euler=head.rotation_euler.to_quaternion().slerp(local.to_quaternion(),.76).to_euler('XYZ',head.rotation_euler)
    if label in ('air','dive','heel','meteor','backAir','airEnd','plunge','vault','rise','linkSky','ledgeHit'):return
    b.context.view_layer.update()
    for suffix in ('L','R'):
        foot=bones['Boot'+suffix]
        if foot.name==tip:continue
        # Solve against the rest sole in armature space, allowing only the
        # front boot to step outward. Don't move a boot used for collision.
        target=foot.bone.head_local.copy()
        if suffix=='R':target.x+=.105*drive
        inv=foot.parent.matrix.to_3x3().inverted()
        foot.location+=inv@(target-foot.head)
        foot.rotation_euler=(inv.to_euler('XYZ'))
