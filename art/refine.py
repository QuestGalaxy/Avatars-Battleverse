"""Non-destructive second skinning pass after build.py and roster.py. Run before motion.py."""
import bpy as b
from pathlib import Path
from mathutils import Vector
root=Path.cwd()
for hero in ['volt','fury','aero','ion','blaze']:
    b.ops.wm.open_mainfile(filepath=str(root/'art'/f'{hero}.blend'))
    body=b.data.objects[hero];rig=b.data.objects['VoltRig']
    if body.vertex_groups.get('LipL'):continue
    b.context.view_layer.objects.active=rig;b.ops.object.mode_set(mode='EDIT')
    edit=rig.data.edit_bones
    groups={}
    for group,parent in [('LipL','Mouth'),('LipR','Mouth'),('Jaw','Mouth'),('RibL','Chest'),('RibR','Chest')]:
        bone=edit.new(group);bone.parent=edit[parent]
        offset=0 if group=='Jaw' else (-1 if group.endswith('L') else 1)*(.14 if parent=='Mouth' else .38)
        bone.head=edit[parent].head+Vector((offset,0,0 if parent=='Mouth' else .28))
        bone.tail=bone.head+Vector((0,.1,0))
    b.ops.object.mode_set(mode='OBJECT')
    for key in ['LipL','LipR','Jaw','RibL','RibR']:groups[key]=body.vertex_groups.new(name=key)
    counts={k:0 for k in groups}
    for v in body.data.vertices:
        x,y,z=v.co
        source={body.vertex_groups[g.group].name:g.weight for g in v.groups}
        if source.get('Mouth',0)>.99:
            edge=min(1,abs(x)/(.15 if hero=='volt' else .21))**1.6
            mid=1.735-.62*x*x if hero=='volt' else 1.875-2*x*x
            jaw=max(0,min(1,.45+(mid-z)*18))*(1-edge)
            parts={'LipL' if x<0 else 'LipR':edge,'Jaw':jaw}
            parent='Mouth'
        elif source.get('Chest',0)>.99 and .69<z<1.42 and abs(x)>.16:
            w=min(1,(abs(x)-.16)*2.8)*min(1,(z-.69)*5,(1.42-z)*5)
            parts={'RibL' if x<0 else 'RibR':w*.75};parent='Chest'
        else:continue
        body.vertex_groups[parent].add([v.index],max(0,1-sum(parts.values())),'REPLACE')
        for key,w in parts.items():
            if w>0:groups[key].add([v.index],w,'REPLACE');counts[key]+=1
    print(hero,counts)
    assert min(counts.values())>0
    b.context.preferences.filepaths.save_version=0
    b.ops.wm.save_as_mainfile(filepath=str(root/'art'/f'{hero}.blend'))
    b.ops.export_scene.gltf(filepath=str(root/'public'/f'{hero}.glb'),export_animations=False,export_texcoords=False)
