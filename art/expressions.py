"""Additive facial animation library. Run after motion.py."""
import bpy as b, math,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
tracks=[]
channels=['Mouth','Jaw','LipL','LipR']+[n+s for n in ['Brow','Lid','Look','Eye'] for s in 'LR']
for i,name in enumerate(['volt','fury','aero','ion','blaze']):
 path=root/'art'/f'{name}-motion.blend'
 b.ops.wm.open_mainfile(filepath=str(path))
 arm=b.data.objects['VoltRig'];anim=arm.animation_data_create();original=anim.action
 scene=b.context.scene;frame=scene.frame_current
 bones=arm.pose.bones
 for a in list(b.data.actions):
  if a.name.startswith('Face.'):b.data.actions.remove(a)
 # Jaw, brow pitch, lid squeeze, sidelong glance, asymmetric smile.
 library={
 'Focus':[(0,0,0,0,0),(.07,6,.12,.009,1),(.1,8,.17,0,0),(.02,3,.08,0,0)],
 'Flinch':[(0,0,0,0,0),(.55,-10,.41,-.014,-4),(.19,-7,.3,-.008,-2),(0,0,0,0,0)],
 'Roar':[(0,7,.22,0,0),(.83,9,0,.004,1),(.47,6,.11,0,0),(.63,7,.06,0,1),(.1,2,.06,0,0)],
 'Taunt':[(0,0,0,0,0),(.22,-8,0,.018,6),(.07,-3,.08,.012,8),(.44,1,.14,-.01,3),(.11,0,.02,0,5),(0,0,0,0,0)],
 'Win':[(0,0,0,0,0),(.22,-9,.08,0,6),(.5,-4,.19,.007,7),(.2,-6,.04,0,5)],
 'Loss':[(0,0,0,0,0),(.32,-12,0,-.009,-5),(.04,-8,.31,0,-2),(.16,-9,.16,0,-3)]}
 library.update({
 'Exhausted':[(.17,-3,.16,0,-2),(.52,-4,.24,.004,-4),(.27,-3,.19,0,-3),(.17,-3,.16,0,-2)],
 'Resolve':[(0,2,.08,0,0),(.14,9,.2,.008,3),(.05,5,.09,0,5),(.08,3,.08,0,4)],
 'Dazed':[(.38,-8,.14,.012,-4),(.13,-7,.46,-.015,-2),(.43,-9,.28,.007,-6),(.24,-4,.19,0,-3)]})
 # Breath, quick scan and impact compression. The last sample closes the scan loop.
 library['Scout']=[(0,1,.02,0,0),(.02,3,.12,.033,2),(.03,5,.08,.032,1),(0,2,.03,-.019,0),(0,1,.02,0,0)]
 library['Bruised']=[(.39,-9,.33,-.017,-5),(.24,-6,.18,.011,-4),(.15,2,.32,.014,-2),(.14,4,.13,0,-2)]
 tracks.append([])
 for label,keys in library.items():
  a=b.data.actions.new('Face.'+name+'.'+label);a.use_fake_user=True;anim.action=a
  stride=[5,6,7,8,5][i] if label!='Flinch' else [3,4,3,4,4][i]
  for j,(jaw,pitch,lid,gaze,smile) in enumerate(keys):
   for n in channels:
    if n not in bones:continue
    p=bones[n];s=-1 if n.endswith('L') else 1
    p.rotation_mode='XYZ';p.rotation_euler=(0,0,0);p.location=(0,0,0);p.scale=(1,1,1)
    k=[.92,1.18,1,.74,1.09][i]
    if n=='Mouth':
     p.rotation_euler.y=math.radians(smile*[.6,-1,1,-.4,.9][i]);p.scale.x=1+.014*smile-.14*jaw;p.scale.z=1+jaw*k;p.location.z=-jaw*.028
    elif n=='Jaw':p.location.z=-jaw*(.015 if not i else .049)*k
    elif n.startswith('Lip'):
     p.location.z=(smile*.007+s*abs(smile)*.0016-jaw*.012)*k
     p.location.x=s*(.001*smile-.012*jaw)
    elif n.startswith('Brow'):
     p.rotation_euler.y=math.radians(-s*pitch*k+smile*.6);p.location.z=-.002*pitch
    elif n.startswith('Look'):p.location.x=gaze*k
    elif n.startswith('Eye'):p.scale.z=1-.27*lid*k
    else:p.location.z=-.13*lid*k
    for prop in ['rotation_euler','location','scale']:p.keyframe_insert(data_path=prop,frame=j*stride+1,group=n)
  rows=[]
  for f in range(1,(len(keys)-1)*stride+2):
   scene.frame_set(f)
   row=[]
   for n in channels:
    if n not in bones:row.extend([0,0,0,1,1]);continue
    p=bones[n];row.extend(round(x,4) for x in [math.degrees(p.rotation_euler.y),p.location.x,p.location.z,p.scale.x,p.scale.z])
   rows.append(row)
  tracks[-1].append(rows)
 anim.action=original
 for n in channels:
  if n in bones:bones[n].matrix_basis.identity()
 scene.frame_set(frame);b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(path))
(root/'src/expressions.ts').write_text('export const channels='+json.dumps(channels)+'\nexport const expressions:number[][][][]='+json.dumps(tracks,separators=(',',':'))+'\n')
