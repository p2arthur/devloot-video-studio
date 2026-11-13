"""Content and timeline integrity; this does not prove that a claim is true."""
import hashlib,json,re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent

def fail(message):raise ValueError(message)
def text(value,label,limit=160):
 if not isinstance(value,str) or not value.strip() or len(value)>limit:fail(f'{label}: expected 1–{limit} characters')
 return value

def digest(config):
 return hashlib.sha256(json.dumps([(s['id'],s['narration']) for s in config['scenes']],ensure_ascii=False).encode()).hexdigest()

def validate(config):
 if config.get('version')!=1:fail('Expected project version 1')
 for key,limit in [('title',22),('repo',65),('repoUrl',250),('brand',20),('openingCaption',55),('closingCaption',55),('workflowTitle',50)]:text(config.get(key),key,limit)
 if not config['repoUrl'].startswith('https://github.com/'):fail('repoUrl must identify the source repository on GitHub')
 for key in ['accent','success']:
  if not re.fullmatch(r'#[0-9a-fA-F]{6}',config.get('style',{}).get(key,'')):fail(f'style.{key}: expected a six-digit hex color')
 sources=config.get('sources',[])
 if not isinstance(sources,list) or not sources:fail('Record source URLs, dates, and supported facts first')
 ids=set()
 for source in sources:
  for key in ['id','url','checked','supports']:text(source.get(key),f'source.{key}',1500)
  if source['id'] in ids:fail('Duplicate source id')
  if not source['url'].startswith(('https://','http://127.0.0.1:')):fail('Expected a traceable source URL')
  if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',source['checked']):fail('Source date must be YYYY-MM-DD')
  ids.add(source['id'])
 scenes=config.get('scenes',[])
 if not isinstance(scenes,list) or not 2<=len(scenes)<=6:fail('This starter supports 2–6 scenes; extend layouts explicitly for other formats')
 seen=set();icons={'search','file','user','code','check','chat'}
 for scene in scenes:
  sid=text(scene.get('id'),'scene.id',40)
  if not re.fullmatch(r'[a-z0-9-]+',sid) or sid in seen:fail('Scene ids must be unique lowercase slugs')
  seen.add(sid)
  text(scene.get('label'),f'{sid}.label',12);text(scene.get('narration'),f'{sid}.narration',1000)
  text(scene.get('basis'),f'{sid}.basis',200);text(scene.get('disclosure'),f'{sid}.disclosure',60)
  if not scene.get('evidence') or any(e not in ids for e in scene['evidence']):fail(f'{sid}: evidence must reference recorded source ids')
  v=scene.get('visual',{});kind=v.get('kind')
  def field(k,limit=50):return text(v.get(k),f'{sid}.visual.{k}',limit)
  def arr(k,lo,hi):
   value=v.get(k)
   if not isinstance(value,list) or not lo<=len(value)<=hi:fail(f'{sid}.{k}: needs {lo}–{hi} items')
   return value
  def rows(k,lo,hi,width,limits):
   for row in arr(k,lo,hi):
    if not isinstance(row,list) or len(row)!=width:fail(f'{sid}.{k}: needs {width} columns')
    for i,cell in enumerate(row):text(cell,f'{sid}.{k}[{i}]',limits[i])
  if kind=='map':
   field('eyebrow',28);field('center',18);field('footer',50)
   for node in arr('nodes',2,6):
    text(node.get('label'),f'{sid}.node.label',14)
    if node.get('icon') not in icons:fail(f'{sid}: unsupported node icon')
  elif kind=='terminal':
   field('title',35);field('command',31);field('status',45);field('footer',48);rows('rows',1,3,2,[30,44])
  elif kind=='cards':
   field('title',45);field('footer',42);rows('cards',1,3,3,[10,28,40])
   if any(c[0] not in icons for c in v['cards']):fail(f'{sid}: unsupported card icon')
  elif kind=='table':
   field('title',35);field('badge',12)
   for a in arr('steps',3,3):text(a,f'{sid}.step',18)
   for a in arr('columns',3,3):text(a,f'{sid}.column',15)
   rows('rows',1,3,3,[18,23,12])
   for a in arr('files',1,2):text(a,f'{sid}.file',9)
  elif kind=='compare':
   field('title',35);field('symbol',3);field('takeaway',44);field('footer',48)
   for card in arr('cards',2,2):
    text(card.get('label'),f'{sid}.card.label',18);text(card.get('subtitle'),f'{sid}.card.subtitle',22)
    if card.get('icon') not in icons:fail(f'{sid}: unsupported comparison icon')
  elif kind=='close':
   field('takeaway',44);field('action',24)
   if v.get('icon') not in icons:fail(f'{sid}: unsupported close icon')
   for a in arr('badges',1,3):text(a,f'{sid}.badge',16)
  else:fail(f'{sid}: choose map, terminal, cards, table, compare, or close')
 if scenes[-1]['visual']['kind']!='close':fail('Last scene must provide a closing hold')
 return config

def caption_groups(scenes):
 groups=[]
 for scene in scenes:
  chunks=[];g=[]
  for word in scene['words']:
   if g and (len(g)>=4 or len(' '.join(w['text'] for w in g))+len(word['text'])>29):chunks.append(g);g=[]
   g.append(word)
   if re.search(r'[.!?]$',word['text']):chunks.append(g);g=[]
  if g:chunks.append(g)
  for i in range(len(chunks)-1,0,-1):
   if len(chunks[i])==1 and not re.search(r'[.!?]$',chunks[i-1][-1]['text']):chunks[i-1].extend(chunks.pop(i))
  groups.extend(chunks)
 return groups

def voice_digest(settings):
 return hashlib.sha256(json.dumps({k:settings[k] for k in ["model","voice","speed"]},sort_keys=True).encode()).hexdigest()

def check_timeline(config,t,media=False):
 if media:
  settings=json.loads((ROOT/'settings.json').read_text())
  if t.get('voiceHash')!=voice_digest(settings):fail('Voice choice changed: run prepare.py')
  master=ROOT/'public/master.wav'
  if not master.exists() or t.get('masterSha256')!=hashlib.sha256(master.read_bytes()).hexdigest():fail('Audio master is missing or differs from the measured build; run prepare.py')
 if t.get('narrationHash')!=digest(config):fail('Narration changed: run prepare.py before rendering')
 if [s['id'] for s in t['scenes']]!=[s['id'] for s in config['scenes']]:fail('Scene order differs from the audio')
 if not isinstance(t.get('duration'),(int,float)) or not 0<t['duration']<180:fail('Invalid duration')
 previous=0
 for planned,measured in zip(config['scenes'],t['scenes']):
  if not previous<=measured['start']<measured['end']<=t['duration']:fail('Scene timing is invalid')
  if measured['end']-measured['start']<2:fail('A scene is too short to read; combine or rewrite it')
  if ' '.join(w['text'] for w in measured['words'])!=planned['narration']:fail('Scene transcript differs')
  previous=measured['end']
 words=t['words'];previous=0
 for word in words:
  if not previous<=word['start']<word['end']<=t['duration']:fail('Invalid or overlapping word timing')
  previous=word['end']
 if ' '.join(w['text'] for w in words)!=' '.join(s['narration'] for s in config['scenes']):fail('Incomplete transcript coverage')
 if [w for g in t['captions'] for w in g]!=words:fail('Captions dropped or duplicated words')
 return t

if __name__=='__main__':
 c=validate(json.loads((ROOT/'project.json').read_text()))
 if '--timeline' in sys.argv:check_timeline(c,json.loads((ROOT/'src/timeline.json').read_text()),media=True)
 print(f'Valid structure: {len(c["scenes"])} scenes. Source support still needs editorial review.')
