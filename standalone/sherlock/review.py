"""Inspect final deliverable metadata and produce review artifacts."""
from pathlib import Path
import json, subprocess
import numpy as np
import soundfile as sf
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parent
review=root/'reviews';tl=json.loads((root/'src/timeline.json').read_text())
canvas=Image.new('RGB',(1080,1280),'#20232b');d=ImageDraw.Draw(canvas)
for i in range(6):
 im=Image.open(review/f'scene-{i+1}.png').convert('RGB');im.thumbnail((350,622));x=i%3*360+5;y=i//3*640
 canvas.paste(im,(x,y));d.text((x+12,y+622),f'SCENE {i+1}',fill='white')
canvas.save(review/'contact-sheet.jpg',quality=92)
Image.open(review/'check-6.png').save(root/'out/poster.png')
canvas=Image.new('RGB',(1400,540),'#20232b');d=ImageDraw.Draw(canvas)
for i,j in enumerate([0,1,3,4,6]):
 im=Image.open(review/f'check-{j}.png').convert('RGB');im.thumbnail((270,480));canvas.paste(im,(i*280+5,0));d.text((i*280+15,500),['Opening','Opening +.35s','Pre-light cut','Post-light cut','Closing hold'][i],fill='white')
canvas.save(review/'transition-review-final.jpg',quality=92)
video=root/'out/sherlock.mp4'
if not video.exists():raise SystemExit('Sheets ready; final video not rendered yet.')
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(video)]))
v=next(s for s in probe['streams'] if s['codec_type']=='video');a=next(s for s in probe['streams'] if s['codec_type']=='audio')
assert (v['width'],v['height'],v['r_frame_rate'],v['pix_fmt'])==(1080,1920,'30/1','yuv420p')
assert v['codec_name']=='h264' and a['codec_name']=='aac'
assert abs(float(probe['format']['duration'])-tl['duration'])<.15
subprocess.run(['ffmpeg','-v','error','-i',str(video),'-f','null','-'],check=True)
words=tl['words']; assert all(w['end']>w['start']>=0 and w['end']<=tl['duration'] for w in words)
assert all(words[i]['start']>=words[i-1]['end'] for i in range(1,len(words)))
assert ' '.join(w['text'] for w in words)==' '.join(s['text'] for s in tl['scenes'])
wave,sr=sf.read(root/'public/master.wav');assert np.isfinite(wave).all() and np.max(np.abs(wave))<1
summary={'file':str(video),'width':v['width'],'height':v['height'],'fps':v['r_frame_rate'],'duration':float(probe['format']['duration']),'frames':int(v['nb_frames']),'video':v['codec_name'],'audio':a['codec_name'],'audio_sample_rate':a['sample_rate'],'audio_channels':a['channels'],'bytes':int(probe['format']['size']),'full_decode':'passed','timed_words':len(words),'exact_transcript_coverage':True,'minimum_word_alignment_score':min(w['confidence'] for w in words),'master_sample_peak':float(np.max(np.abs(wave)))}
(review/'technical-checks.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
for i,t in enumerate([4,10.4,16,22,28,39.4]):
 subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',str(video),'-frames:v','1','-update','1',str(review/f'encoded-{i+1}.jpg')],check=True)
canvas=Image.new('RGB',(1080,1280),'#20232b')
for i in range(6):
 im=Image.open(review/f'encoded-{i+1}.jpg');im.thumbnail((350,622));canvas.paste(im,(i%3*360+5,i//3*640))
canvas.save(review/'encoded-contact-sheet.jpg',quality=92)
