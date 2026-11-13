"""Standalone audio + measured timeline. No application jobs, store, or renderer."""
from pathlib import Path
import json, urllib.request, importlib.util
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('ctc', ROOT / 'align_ctc.py')
ctc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ctc)
scenes = json.loads((ROOT/'script.json').read_text())
model, bundle = ctc.load_aligner(ROOT.parent.parent/'data/voicestudio/models/whisper')
rate = 24000
chunks = [np.zeros(int(.25*rate), dtype=np.float32)]
samples = len(chunks[0])
words, timings = [], []
for scene in scenes:
    out = ROOT/'public'/f"{scene['id']}.wav"
    request = dict(model='mlx-audio', voice='am_puck', input=scene['text'], response_format='wav', speed=1.04, language='en')
    (ROOT/'source'/f"{scene['id']}-speech.json").write_text(json.dumps(request,indent=2))
    if not out.exists():
        req=urllib.request.Request('http://127.0.0.1:3900/v1/audio/speech',data=json.dumps(request).encode(),headers={'Content-Type':'application/json'})
        out.write_bytes(urllib.request.urlopen(req,timeout=180).read())
    audio,sr=sf.read(out,dtype='float32')
    assert sr==rate and audio.ndim==1 and np.isfinite(audio).all()
    offset=samples/rate
    result=ctc.align(str(out),scene['text'],model,bundle)
    local=[{**w,'start':round(w['start']+offset,4),'end':round(w['end']+offset,4)} for w in result['words']]
    words.extend(local)
    timings.append({**scene,'start':offset,'end':(samples+len(audio))/rate,'words':local})
    chunks.extend([audio,np.zeros(int(.28*rate),dtype=np.float32)])
    samples+=len(audio)+int(.28*rate)
    print(scene['id'],round(len(audio)/rate,2),'seconds',flush=True)
chunks.append(np.zeros(int(1.7*rate),dtype=np.float32))
joined=np.concatenate(chunks)
sf.write(ROOT/'public/voice.wav',joined,rate,subtype='PCM_16')
timeline={'duration':len(joined)/rate,'fps':30,'scenes':timings,'words':words}
(ROOT/'src/timeline.json').write_text(json.dumps(timeline,indent=2))
(ROOT/'source/narration.txt').write_text('\n\n'.join(s['text'] for s in scenes))
print('Total duration:',timeline['duration'],flush=True)
