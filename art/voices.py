"""Build the voice sheet using Kokoro ONNX 1.0, 24 kHz mono. Pass model and voice bank paths."""
from kokoro_onnx import Kokoro
import numpy as np, soundfile as sf, scipy.signal as dsp
import sys,json
engine=Kokoro(*sys.argv[1:3])
lines=[
 ("am_onyx",.91,["Fight!","Knockout!","Victory!","Defeat.","Final stock!","Perfect!"]),
 ("am_puck",1.14,["Volt!","Catch me!","Heartstorm Nova!","Too slow!"]),
 ("af_kore",.91,["Fury!","Bring it!","Rage overload!","Stay down!"]),
 ("af_sky",1.055,["Aero!","Going up!","Heaven's judgment!","Sky high!"]),
 ("bm_george",.94,["Ion!","Freeze!","Absolute zero!","Shatter!"]),
 ("am_fenrir",.90,["Blaze!","Burn!","Supernova!","Lights out!"])]
for (_,_,script),extra in zip(lines,[
 ["Overtime!","Champion!","Shield break!"],
 ["Stay sharp!","Lightning fast!"],["My turn!","Unstoppable!"],["Wings up!","Clear skies!"],
 ["Calculated.","Absolute control!"],["Heating up!","Still burning!"]]):
 script.extend(extra)
sheet=[];index={};sr=24000
for i,(voice,rate,script) in enumerate(lines):
 for j,text in enumerate(script):
  x,hz=engine.create(text,voice=voice,speed=1.09 if j==2 and i else 1.16)
  assert hz==sr
  x=dsp.resample_poly(x,1000,round(rate*1000))
  x=dsp.sosfilt(dsp.butter(2,85,'highpass',fs=sr,output='sos'),x)
  hot=np.flatnonzero(abs(x)>.012)
  x=x[max(0,hot[0]-320):hot[-1]+820]
  x=np.pad(np.tanh(x/(.57*max(abs(x)))),(0,6200))
  if i==4:x*=.86+.14*np.cos(2*np.pi*34*np.arange(len(x))/sr)
  if i==5:x=np.tanh(1.35*x)
  if i in (0,2,4,5):
   sub=dsp.resample_poly(x,10,9)[:len(x)]
   x+=sub*(.28 if i==0 else .16)
  for lag,amp in [(675,.18),(1188,.12),(2240,.08),(4320,.041)]:
   x[lag:]+=amp*x[:-lag]
  x*=.88/max(abs(x));x[-600:]*=np.linspace(1,0,600)
  key=['fight','ko','win','lose','last','perfect','overtime','champion','break'][j] if not i else ['select','skill','super','taunt','counter','victory'][j]+str(i-1)
  index[key]=[sum(map(len,sheet))/sr,len(x)/sr]
  print(key,round(len(x)/sr,2),flush=True)
  sheet.extend([x,np.zeros(2400)])
sf.write('public/cast.wav',np.concatenate(sheet),sr)
open('src/cast.ts','w').write('export const cast:Record<string,number[]>='+json.dumps(index)+';\n')
