"""Build rig-weighted trim and signature glove markings from the original roster."""
import bpy as b,bmesh
from pathlib import Path
from math import tau,cos,sin
from mathutils import Vector as V
root=Path.cwd()
for index,name in enumerate(['volt','fury','aero','ion','blaze']):
 b.ops.wm.open_mainfile(filepath=str(root/'art'/(name+'.blend')))
 body=b.data.objects[name];mesh=body.data
 bm=bmesh.new();bm.from_mesh(mesh);weights=bm.verts.layers.deform.verify()
 mats={m.name:i for i,m in enumerate(mesh.materials)}
 def cord(points,bone,material,r=.012):
  path=[V((x,-z,y)) for x,y,z in points]
  prev=None
  for i,p in enumerate(path):
   t=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
   u=t.cross(V((0,1,0)) if abs(t.y)<.94 else V((0,0,1))).normalized()
   v=t.cross(u);ring=[]
   for j in range(6):
    a=tau*j/6;w=bm.verts.new(p+r*(cos(a)*u+sin(a)*v))
    w[weights][body.vertex_groups[bone].index]=1;ring.append(w)
   if prev:
    for j in range(6):
     poly=bm.faces.new((prev[j-1],prev[j],ring[j],ring[j-1]))
     poly.smooth=True;poly.material_index=mats.get(material,mats.get('gold',0))
   prev=ring
 for side,k in [(-1,'L'),(1,'R')]:
  for j in range(12):
   angles=[tau*(j+t)/12 for t in (0,.38,.76)]
   cord([(side*1.04+.266*cos(a),1.138+.26*sin(a),.432) for a in angles],'Elbow'+k,'edge' if j%3 else 'glint',.011)
  cord([(side*.65+.425*sin(a*.125),.138+.024*cos(a*.25),.1+.508*cos(a*.125)) for a in range(52)],'Boot'+k,'gold',.014)
  patterns=[[(.065,.14),(-.067,.01),(.026,.01),(-.06,-.135)],[(-.1,.065),(0,-.083),(.1,.065)],[(-.11,-.08),(.1,.08),(.034,-.045)],[(0,.14),(.09,0),(0,-.14),(-.09,0),(0,.14)],[(-.09,-.06),(-.048,.085),(.01,-.04),(.085,.10)]]
  cord([(side*(1.055+x),1.19+y,.858-.8*x*x-1.15*y*y) for x,y in patterns[index]],'Hand'+k,'gold',.021)
  # Segmented shoulder piping, cuff seams and a personal boot crest.
  metal=['gold','edge','gilt','frost','magma'][index]
  for j in range(3):
   arcs=[.31+j*.87+.72*t/8 for t in range(9)]
   cord([(side*(.796+.324*cos(a)),1.133+.263*sin(a),.087) for a in arcs],'Arm'+k,metal,.019)
  for j in [-1,1]:
   cord([(side*(.65+.18*j+.093*cos(a)),.2+.086*sin(a),.558-.006*cos(a)) for a in [tau*i/20 for i in range(21)]],'Boot'+k,'edge',.013)
  cord([(side*(.65+.69*x),.20+.62*y,.585) for x,y in patterns[index]],'Boot'+k,metal,.017)
  for j in range(6):
   a=tau*j/6
   cord([(side*(1.044+.239*cos(a+t)),1.138+.236*sin(a+t),.498) for t in [0,.21,.42,.63]],'Elbow'+k,metal,.012)
  # Small bevels catch the moving studio light in a hero close-up.
  if name=='volt':
   yaw=side*.208
   def bezel(a,r):
    x,z=r*cos(a),.191
    return (side*.556+x*cos(yaw)+z*sin(yaw),2.245+r*sin(a),1.035+z*cos(yaw)-x*sin(yaw))
   for j in range(8):
    cord([bezel(tau*(j+.16+.064*t)/8,.425) for t in range(9)],'Head','gold' if j%2==0 else 'edge',.007)
  elif name=='fury':
   for j in range(14):
    a=tau*j/14
    cord([(side*.406+r*cos(a),2.352+r*sin(a),1.495-.64*(r-.17)) for r in (.17,.208)],'Look'+k,'candy',.006)
   cord([(side*.406+.036*cos(a),2.289+.015*sin(a),1.549) for a in [tau*i/10 for i in range(11)]],'Look'+k,'glint',.006)
  else:
   for j in range(4):
    u=side*(.08+.055*j)
    cord([(side*.52+u+t,2.266+side*.29*(u+t)-.011*j,1.324-.28*side*(u+t)-.48*u*u) for t in (-.013,.013)],'Look'+k,'glint',.008)
   for j in range(3):
    cord([(.259*sin(a)*side,1+.259*cos(a),.664) for a in [j*1.047+.19+.08*t for t in range(9)]],'Chest',metal,.009)
 bm.to_mesh(mesh);bm.free();mesh.update()
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(root/'art'/(name+'-trim.blend')))
 b.ops.export_scene.gltf(filepath=str(root/'public'/(name+'.glb')),export_animations=False,export_apply=False,export_texcoords=False)
