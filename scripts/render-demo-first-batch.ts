import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { chromium } from 'playwright';
import { demoFirstBatch } from '../shared/demo-first-batch';
import { artifacts } from '../server/config';
import { run } from '../server/process';
import { musicMixFilter } from '../server/music';
import { captureMotionReadme } from '../server/motion-readme';
import { subtitles } from '../server/timeline';
import type { Caption, Project, VoiceArtifact, WordTiming } from '../shared/types';
import type { DemoFirstProps, DemoFirstShot } from '../motion/demo-first';

const mode = process.argv[2] ?? 'stills';
const only = process.argv[3];
const research = path.resolve('data/reviews/githubsignals-demo-first-2026-11-11');
const production = path.join(research, 'production');
const exportsRoot = path.resolve('data/exports/githubsignals-demo-first-45');
const browserExecutable = chromium.executablePath();
const serveUrl = await bundle({ entryPoint: path.resolve('motion/index.tsx'), publicDir: null });

function shortCaptions(source: Caption[]): Caption[] {
  const words = source.flatMap(c => c.words ?? []);
  const groups: WordTiming[][] = [];
  for (let i=0;i<words.length;) {
    const group: WordTiming[]=[];
    while (i<words.length && group.length<3) {
      const w=words[i];
      if(group.length && (group.map(w=>w.text).join(' ').length+1+w.text.length>22 || w.start-group.at(-1)!.end>.45)) break;
      group.push(w);i++;
      if(/[.!?]$/.test(w.text)) break;
    }
    groups.push(group);
  }
  return groups.map((g,i)=>({ text:g.map(w=>w.text).join(' '), start:g[0].start, end:Math.min(groups[i+1]?.[0].start??44.5,Math.max(g.at(-1)!.end+.16,g[0].start+.55)), words:g }));
}

for (const item of demoFirstBatch.filter(i => !only || i.id===only)) {
  const directory = path.join(exportsRoot,item.id);
  await mkdir(directory,{recursive:true});
  const voice: VoiceArtifact & {audio:string;tempo:number;originalSeconds:number} = JSON.parse(await readFile(path.join(production,item.id,'voice.json'),'utf8'));
  const project: Project = JSON.parse(await readFile(path.join(production,item.id,'project.json'),'utf8'));
  const base = path.join(artifacts,'demo-first-45',item.id,'media');
  await mkdir(base,{recursive:true});
  async function media(source:string,name:string) {
    const target=path.join(base,name);
    await copyFile(source,target);
    return `http://127.0.0.1:4318/artifacts/demo-first-45/${item.id}/media/${name}`;
  }
  async function video(source:string,name:string) {
    const src=await media(source,name);
    const data=JSON.parse(await run('ffprobe',['-v','error','-show_entries','format=duration','-of','json',source]));
    return {src,kind:'video' as const,sourceFrames:Math.floor(Number(data.format.duration)*30)};
  }
  const timings=voice.timings.map((t,i)=>({from:Math.round(t.start*30),to:i===voice.timings.length-1?1350:Math.round(t.end*30)}));
  let shots:DemoFirstShot[]=[];
  if(item.id==='line-art-animation') {
    const village=await video(path.join(production,'captures/village.mp4'),'village.mp4');
    const walker=await video(path.join(production,'captures/walker.mp4'),'walker.mp4');
    shots=timings.map((t,i)=>({...t,...(i===1||i===2?walker:village),offset:i===2?90:i===3?240:i===5?100:0}));
  } else if(item.id==='robokit') {
    const source=path.join(research,'openrobokit--robokit/media');
    const pen=await video(path.join(source,'pen.mp4'),'pen.mp4');
    const cube=await video(path.join(source,'wuji-cube.mp4'),'cube.mp4');
    const climb=await video(path.join(source,'g1-climb.mp4'),'climb.mp4');
    const notebook=await video(path.join(source,'notebook.mp4'),'notebook.mp4');
    const carry=await video(path.join(source,'g1-box.mp4'),'carry.mp4');
    const clips=[pen,pen,cube,notebook,carry,pen];
    shots=timings.map((t,i)=>({...t,...clips[i],layout:'light-stage',label:'RoboKit · published simulation',zoom:i===4?1:i===3?1.2:1.1,offset:i===1?150:0}));
    const humanoid=voice.captions.flatMap(c=>c.words??[]).find(w=>w.text.toLowerCase()==='humanoid');
    const split=humanoid?Math.round((humanoid.start-.3)*30):Math.round((timings[2].from+timings[2].to)/2);
    shots.splice(2,1,{...shots[2],to:split},{...timings[2],...climb,from:split,layout:'light-stage',zoom:1,label:'RoboKit · published simulation'});
  } else if(item.id==='musike') {
    const source=path.join(research,'Ernani1234--musike/media');
    const names=['home','home','search-a-list','album','mobile','customize'];
    for (const [i,t] of timings.entries()) {
      shots.push({...t,src:await media(path.join(source,names[i]+'.jpg'),names[i]+'.jpg'),kind:'image',layout:'cover',position:i===0?'64% 50%':i===4?'50% 50%':'55% 50%',label:'Musike · published project screens',zoom:i===4?1:1.04});
    }
    const captured=await captureMotionReadme({id:'musike-demo-first',name:item.name,repo:item.repo,commit:item.commit,category:'Music player',pitch:item.narration[0],color:'#f5db54',credits:'Published project screens',license:'LICENSE',assets:[],beats:[]});
    shots[5]={...timings[5],src:`http://127.0.0.1:4318/artifacts/${captured.relative}`,kind:'image',layout:'document',pan:[120,600],label:'Musike · pinned README'};
  } else {
    const source=path.join(research,'jrouwe--JoltPhysics/media');
    const ragdolls=await video(path.join(source,'pwyCW0yNKMA.mp4'),'ragdolls.mp4');
    const vehicle=await video(path.join(source,'A_gvLH4KKDA.mp4'),'vehicle.mp4');
    const sleep=await video(path.join(source,'7ZMm7yObpqs.mp4'),'sleep.mp4');
    const clips=[ragdolls,ragdolls,vehicle,sleep,vehicle,ragdolls];
    shots=timings.map((t,i)=>({...t,...clips[i],layout:'cover',label:'Jolt Physics · author demo',offset:i===0?10:i===1?30:i===4?330:i===3?90:0,position:i===2||i===4?'40% 50%':'48% 50%'}));
  }
  const props:DemoFirstProps={name:item.name,repo:item.repo,shots,captions:shortCaptions(voice.captions)};
  await writeFile(path.join(directory,'props.json'),JSON.stringify(props,null,2));
  await writeFile(path.join(directory,'caption.txt'),item.caption);
  await writeFile(path.join(directory,'captions.srt'),subtitles(props.captions,'srt'));
  const composition=await selectComposition({serveUrl,id:'DemoFirst45',inputProps:props,browserExecutable});
  if(mode==='stills') {
    const reviewFrames = process.argv[4] ? process.argv[4].split(',').map(Number) : [15,105,Math.min(timings[2].from+60,650),Math.min(timings[3].from+60,1000),Math.min(timings[4].from+60,1200),1310];
    for(const frame of reviewFrames) {
      await renderStill({serveUrl,composition,inputProps:props,browserExecutable,frame,imageFormat:'jpeg',output:path.join(directory,`review-${frame}.jpg`)});
    }
    console.log(`${item.id}: six representative frames ready.`);
    continue;
  }
  const picture=path.join(directory,'picture.mp4');
  let lastProgress=-1;
  if(mode!=='finish') await renderMedia({serveUrl,composition,inputProps:props,browserExecutable,codec:'h264',outputLocation:picture,concurrency:2,crf:18,x264Preset:'fast',onProgress:({progress})=>{const step=Math.floor(progress*5)*20;if(step>lastProgress){lastProgress=step;console.log(`${item.id}: ${step}%`);}}});
  if(!project.music)throw new Error('No selected soundtrack.');
  const music=path.join(artifacts,project.music.audio);
  const final=path.join(directory,'reel.mp4');
  await run('ffmpeg',['-y','-v','error','-i',picture,'-i',voice.audio,'-stream_loop','-1','-i',music,'-filter_complex',musicMixFilter(45,{enabled:true,selection:'auto',volumeDb:-18,ducking:true},'1:a','2:a'),'-map','0:v:0','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-t','45','-movflags','+faststart',final]);
  const probe=JSON.parse(await run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',final]));
  const v=probe.streams.find((s:any)=>s.codec_type==='video'), a=probe.streams.find((s:any)=>s.codec_type==='audio');
  if(v.width!==1080||v.height!==1920||v.avg_frame_rate!=='30/1'||!a||Math.abs(Number(probe.format.duration)-45)>.05)throw new Error(`${item.id}: export QA failed`);
  await run('ffmpeg',['-y','-v','error','-ss','0.6','-i',final,'-frames:v','1',path.join(directory,'cover.jpg')]);
  await writeFile(path.join(directory,'manifest.json'),JSON.stringify({repository:item.repo,commit:item.commit,duration:45,width:1080,height:1920,fps:30,narration:item.narration,voice:{provider:'voicestudio',voice:'Puck',alignment:voice.alignmentEngine,originalSeconds:voice.originalSeconds,tempo:voice.tempo,spokenSeconds:44.2},music:project.music,subtitles:{font:'IBM Plex Sans Bold',size:88,backing:'opaque near-black',maxWords:3,maxCharacters:22,alignment:'measured, rescaled with voice'},shots,scheduledFor:item.slot,schedulingStatus:'not scheduled',caption:item.caption,verifiedAt:new Date().toISOString()},null,2));
  console.log(`\n${item.id}: finished 45-second narrated Reel with ducked music.`);
}
