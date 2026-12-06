"""Build deterministic original scores and scene beds; third-party sources credited separately."""
import sys, json, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
sys.path.insert(0, str(Path('output/audio-tools').resolve()))
import soundfile as sf
import imageio_ffmpeg, subprocess
ROOT=Path('public/assets/audio/phase3'); RATE=24000
rng=np.random.default_rng(20260923)
def normalize(x,rms=.075,peak=.72):
 x=x-np.mean(x); level=np.sqrt(np.mean(x*x))
 if level>0:x=x*rms/level
 return x*min(1,peak/(np.max(np.abs(x))+1e-9))
def write(path,x):
 path.parent.mkdir(parents=True,exist_ok=True)
 with wave.open(str(path),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes((np.clip(x,-.99,.99)*32767).astype('<i2').tobytes())
def source(name,seconds=24,start=2):
 decoded=Path('output')/f'phase3-{name}.wav'
 subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-i',str(ROOT/'sources'/f'{name}.ogg'),'-ar',str(RATE),'-ac','1',str(decoded)],check=True)
 x,sr=sf.read(decoded);x=x.mean(axis=1) if x.ndim>1 else x
 from math import gcd
 g=gcd(sr,RATE);x=resample_poly(x,RATE//g,sr//g);x=x[int(start*RATE):]
 if len(x)<seconds*RATE:x=np.tile(x,int(np.ceil(seconds*RATE/len(x)))+1)
 x=x[:seconds*RATE]; n=RATE//2
 x[:n]*=np.linspace(0,1,n);x[-n:]*=np.linspace(1,0,n)
 return x
def low(x,hz):return sosfilt(butter(3,hz,fs=RATE,output='sos'),x)
room=normalize(source('quiet-room'),.04)
restaurant=normalize(low(source('restaurant'),1600),.045)
clock=normalize(source('clock'),.02)
n=len(room);t=np.arange(n)/RATE
noise=low(rng.normal(0,1,n),260)
car=normalize(noise+.08*np.sin(2*np.pi*48*t)*(1+.15*np.sin(2*np.pi*.11*t)),.06)
profiles={'office':room,'home':room*.4+clock*.55,'family-dinner':restaurant*.8+room*.25,'club':low(restaurant,1000)*.8+room*.2,'car-night':car,'interrogation':room*.35+clock*.7}
for name,x in profiles.items():write(ROOT/'environment'/f'{name}.wav',normalize(x,.065))
# Original 48-second multivoice arrangement: soft piano harmonics, bowed bass and restrained string pads.
for name,chords in {'interrogation':[[38,45,53],[41,48,57],[36,43,50],[38,45,52]],'ending-severe':[[36,43,51],[32,39,48],[34,41,50],[36,43,48]]}.items():
 seconds=48;n=seconds*RATE;x=np.zeros(n)
 def note(midi,start,duration,level,kind):
  f=440*2**((midi-69)/12);ln=int(duration*RATE);tt=np.arange(ln)/RATE
  if kind=='piano':sig=sum(np.sin(2*np.pi*f*h*tt)*np.exp(-tt*(.6+h*.27))/h**1.8 for h in range(1,6));env=(1-np.exp(-tt*45))*np.minimum(1,(duration-tt)/.7)
  else:sig=sum(np.sin(2*np.pi*f*h*tt+.008*np.sin(2*np.pi*4.7*tt))/h**2 for h in range(1,5));env=np.minimum(1,tt/1.5)*np.minimum(1,(duration-tt)/2)
  st=int(start*RATE);end=min(n,st+ln);x[st:end]+=sig[:end-st]*env[:end-st]*level
 for bar,chord in enumerate(chords):
  for i,m in enumerate(chord):note(m,bar*12,11.8,.055 if i==0 else .022,'strings')
  for k,m in enumerate([chord[1]+12,chord[2]+12,chord[1]+12]):note(m,bar*12+1+k*3.5,5,.09 if name=='interrogation' else .075,'piano')
 # Soft room reflections without huge cinematic swells.
 dry=x.copy()
 for sec,gain in [(.19,.13),(.37,.08),(.61,.035)]:offset=int(sec*RATE);x[offset:]+=dry[:-offset]*gain
 fade=RATE;x[:fade]*=np.linspace(0,1,fade);x[-fade:]*=np.linspace(1,0,fade)
 write(ROOT/'music'/f'{name}.wav',normalize(x,.095))
print('Created 6 scene beds and 2 original score WAVs')
