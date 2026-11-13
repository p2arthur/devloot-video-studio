"""Direct local speech, acoustic alignment, original score, and measured captions."""
from pathlib import Path
import hashlib,json,subprocess,urllib.request
import numpy as np
import soundfile as sf
import align_ctc as ctc
from contract import ROOT,validate,digest,caption_groups,check_timeline,voice_digest
c=validate(json.loads((ROOT/'project.json').read_text()))
settings=json.loads((ROOT/'settings.json').read_text());runtime=Path(settings['voiceRuntime'])
if not settings.get('voice') or not settings.get('model'):raise ValueError('Select an available voice and engine in settings.json before generation')
if not isinstance(settings.get('speed'),(int,float)) or not .8<=settings['speed']<=1.2:raise ValueError('Choose a natural speech speed between 0.8 and 1.2')
if settings['voiceUrl'] not in ['http://127.0.0.1:3900','http://localhost:3900']:raise ValueError('This helper uses the existing local backend; adapt explicitly for a different endpoint')
rate=24000;chunks=[np.zeros(int(.25*rate),dtype=np.float32)];samples=len(chunks[0]);words=[];scenes=[];model=bundle=None;connected=False
for scene in c['scenes']:
 request=dict(model=settings['model'],voice=settings['voice'],input=scene['narration'],response_format='wav',speed=settings['speed'],language='en')
 key=hashlib.sha256(json.dumps(request,sort_keys=True).encode()).hexdigest()[:16]
 out=ROOT/'public'/f'{scene["id"]}-{key}.wav'
 if not out.exists():
  if not connected:
   for path in ['/health','/openapi.json','/v1/audio/voices']:
    value=json.load(urllib.request.urlopen(settings['voiceUrl']+path,timeout=30))
    (ROOT/'source'/('voice-'+path.split('/')[-1]+'.json')).write_text(json.dumps(value,indent=2))
   connected=True
  req=urllib.request.Request(settings['voiceUrl']+'/v1/audio/speech',data=json.dumps(request).encode(),headers={'Content-Type':'application/json'})
  audio_bytes=urllib.request.urlopen(req,timeout=180).read()
  temp=out.with_suffix('.tmp.wav');temp.write_bytes(audio_bytes)
  audio,sr=sf.read(temp,dtype='float32')
  if sr!=rate or audio.ndim!=1 or not len(audio) or not np.isfinite(audio).all():raise ValueError('Expected finite mono 24 kHz audio')
  temp.replace(out)
 (ROOT/'source'/f'{scene["id"]}-speech.json').write_text(json.dumps(request,indent=2))
 audio,sr=sf.read(out,dtype='float32')
 if sr!=rate or audio.ndim!=1 or not len(audio) or not np.isfinite(audio).all():raise ValueError('Invalid cached speech')
 alignment_key=hashlib.sha256(out.read_bytes()+scene['narration'].encode()).hexdigest()
 cache=out.with_suffix('.alignment.json')
 result=json.loads(cache.read_text()) if cache.exists() else {}
 if result.get('key')!=alignment_key:
  if model is None:model,bundle=ctc.load_aligner(runtime/'models/whisper')
  result={**ctc.align(str(out),scene['narration'],model,bundle),'key':alignment_key};cache.write_text(json.dumps(result))
 offset=samples/rate
 local=[{**w,'start':round(w['start']+offset,4),'end':round(w['end']+offset,4)} for w in result['words']]
 words.extend(local);scenes.append(dict(id=scene['id'],start=offset,end=(samples+len(audio))/rate,words=local))
 chunks.extend([audio,np.zeros(int(.28*rate),dtype=np.float32)]);samples+=len(audio)+int(.28*rate)
 print(scene['id'],round(len(audio)/rate,2),'seconds',flush=True)
chunks.append(np.zeros(int(1.7*rate),dtype=np.float32));joined=np.concatenate(chunks)
sf.write(ROOT/'public/voice.wav',joined,rate,subtype='PCM_16')
t=dict(duration=len(joined)/rate,fps=30,narrationHash=digest(c),voiceHash=voice_digest(settings),scenes=scenes,words=words,captions=caption_groups(scenes));check_timeline(c,t)
pending=ROOT/'src/timeline-pending.json';pending.write_text(json.dumps(t,indent=2))
(ROOT/'source/narration.txt').write_text('\n\n'.join(s['narration'] for s in c['scenes']))
def stamp(s):
 ms=round(s*1000);return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
(ROOT/'out/reel.srt').write_text('\n\n'.join(f'{i+1}\n{stamp(g[0]["start"])} --> {stamp(g[-1]["end"])}\n'+' '.join(w['text'] for w in g) for i,g in enumerate(t['captions']))+'\n')
subprocess.run([str(runtime/'venv/bin/python'),str(ROOT/'sound.py'),str(pending)],check=True)
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(ROOT/'public/voice.wav'),'-i',str(ROOT/'public/score.wav'),'-filter_complex','[0:a]loudnorm=I=-17:TP=-2:LRA=8,aresample=48000[v];[v][1:a]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.89:level=0[a]','-map','[a]','-c:a','pcm_s24le',str(ROOT/'public/master-pending.wav')],check=True)
(ROOT/'public/master-pending.wav').replace(ROOT/'public/master.wav')
t['masterSha256']=hashlib.sha256((ROOT/'public/master.wav').read_bytes()).hexdigest()
pending.write_text(json.dumps(t,indent=2));pending.replace(ROOT/'src/timeline.json')
check_timeline(c,t,media=True)
print('Audio and measured timeline ready:',round(t['duration'],2),'seconds')
