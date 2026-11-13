"""Check encoded media, extract frames, and make a phone-size contact sheet."""
import argparse,hashlib,json,math,subprocess
from pathlib import Path
from PIL import Image,ImageDraw
from contract import ROOT,validate,check_timeline
parser=argparse.ArgumentParser();parser.add_argument('--mode',choices=['stills','sample','preview','final'],default='final');a=parser.parse_args()
c=validate(json.loads((ROOT/'project.json').read_text()));t=check_timeline(c,json.loads((ROOT/'src/timeline.json').read_text()),media=True)
review=ROOT/'reviews'
if a.mode!='stills':
 video=ROOT/'out'/('reel.mp4' if a.mode=='final' else a.mode+'.mp4')
 manifest=json.loads(video.with_suffix('.render.json').read_text())
 if manifest['mode']!=a.mode or manifest['videoSha256']!=hashlib.sha256(video.read_bytes()).hexdigest():raise ValueError('Export does not match its render record')
 for relative,expected_hash in manifest['inputs'].items():
  if expected_hash!=hashlib.sha256((ROOT/relative).read_bytes()).hexdigest():raise ValueError(f'{relative} changed after this export; render again')
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(video)]))
 v=next(s for s in probe['streams'] if s['codec_type']=='video');audio=next(s for s in probe['streams'] if s['codec_type']=='audio')
 scale=.5 if a.mode=='preview' else 1;expected=min(2,t['duration']) if a.mode=='sample' else t['duration']
 if (v['width'],v['height'],v['r_frame_rate'],v['pix_fmt'])!=(int(1080*scale),int(1920*scale),'30/1','yuv420p'):raise ValueError('Unexpected video format')
 if v['codec_name']!='h264' or audio['codec_name']!='aac' or v.get('color_range')!='tv' or v.get('color_space')!='bt709':raise ValueError('Unexpected codecs or color metadata')
 if abs(float(probe['format']['duration'])-expected)>.15:raise ValueError('Video duration differs from the measured timeline')
 subprocess.run(['ffmpeg','-v','error','-i',str(video),'-f','null','-'],check=True)
 report=dict(mode=a.mode,file=str(video),duration=float(probe['format']['duration']),width=v['width'],height=v['height'],fps=v['r_frame_rate'],video=v['codec_name'],audio=audio['codec_name'],colorSpace=v.get('color_space'),pixelFormat=v['pix_fmt'],frames=int(v['nb_frames']),bytes=int(probe['format']['size']),fullDecode='passed',transcriptWords=len(t['words']),minimumAlignmentScore=min(w['confidence'] for w in t['words']),visualInspection='required',realTimeListening='not established by this check')
 (review/f'{a.mode}-technical-checks.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
 times=[(s['start']+s['end'])/2 for s in t['scenes']] if a.mode!='sample' else [.4,1.3]
 frames=[]
 for i,time in enumerate(times):
  output=review/f'{a.mode}-encoded-{i+1}.jpg';subprocess.run(['ffmpeg','-v','error','-y','-ss',str(time),'-i',str(video),'-frames:v','1','-update','1',str(output)],check=True);frames.append(output)
 if a.mode=='final':subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t['duration']-.45),'-i',str(video),'-frames:v','1','-update','1',str(ROOT/'out/poster.png')],check=True)
else:frames=sorted(review.glob('scene-*.png'))
if not frames:raise ValueError('Render stills before making the contact sheet')
canvas=Image.new('RGB',(1080,640*math.ceil(len(frames)/3)),'#20232b');draw=ImageDraw.Draw(canvas)
for i,file in enumerate(frames):
 im=Image.open(file).convert('RGB');im.thumbnail((350,622));x=i%3*360+5;y=i//3*640;canvas.paste(im,(x,y));draw.text((x+10,y+624),file.stem,fill='white')
canvas.save(review/f'{a.mode}-contact-sheet.jpg',quality=92)
print('Inspect:',review/f'{a.mode}-contact-sheet.jpg')
