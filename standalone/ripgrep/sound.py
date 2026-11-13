from pathlib import Path
import json,sys
import numpy as np
import soundfile as sf
root=Path(__file__).resolve().parent
tl=json.loads((Path(sys.argv[1]) if len(sys.argv)>1 else root/'src/timeline.json').read_text())
sr=48000; duration=tl['duration']; n=int(np.ceil(duration*sr)); mix=np.zeros((n,2),dtype=np.float64)
rng=np.random.default_rng(420)
def add(start,signal,pan=0):
 a=int(start*sr); b=min(n,a+len(signal));
 if b<=a:return
 mix[a:b,0]+=signal[:b-a]*np.sqrt((1-pan)/2)
 mix[a:b,1]+=signal[:b-a]*np.sqrt((1+pan)/2)
def tone(freq,length,amp):
 t=np.arange(int(length*sr))/sr
 return amp*(np.sin(2*np.pi*freq*t)+.2*np.sin(4*np.pi*freq*t))*np.exp(-t*3.6)*(1-np.exp(-t*65))
# Original restrained D-minor electronic pulse; no borrowed recording.
notes=[146.832,220,293.665,349.228,130.813,196,261.626,329.628]
beat=60/110
for k,start in enumerate(np.arange(.25,duration-1,beat/2)):
 freq=notes[(k//16*4+k%4)%len(notes)]
 add(start,tone(freq*(2 if k%4==3 else 1),1.3,.025),.4*np.sin(k))
 if k%4==0:
  t=np.arange(int(.32*sr))/sr
  add(start,.055*np.sin(2*np.pi*(48*t+1.8*(1-np.exp(-t*35))))*np.exp(-t*16))
 if k%2:
  t=np.arange(int(.04*sr))/sr
  noise=rng.normal(0,1,len(t));noise=np.r_[0,np.diff(noise)]
  add(start,.008*noise*np.exp(-t*100),.3)
for i,scene in enumerate(tl['scenes']):
 t=np.arange(int(.28*sr))/sr
 add(scene['start'],.1*np.sin(2*np.pi*(65*t+3*(1-np.exp(-t*18))))*np.exp(-t*14))
 if i in [1,2,3]:
  for j in range(3):
   add(scene['start']+.8+j*.5,tone(660+j*110,.16,.035),.15*(j-1))
# Resolve under the final hold.
for i,f in enumerate([146.832,220,293.665]):add(duration-2.0,tone(f,1.9,.035),i*.35-.35)
fade=np.minimum(np.arange(n)/sr/.1,1)*np.minimum((n-np.arange(n))/sr/1.5,1)
mix*=fade[:,None]
sf.write(root/'public/score.wav',mix,sr,subtype='PCM_24')
print('Original score:',duration,'seconds')
