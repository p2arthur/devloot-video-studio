import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderMedia,renderStill} from '@remotion/renderer';
import {chromium} from 'playwright';
const root=path.dirname(fileURLToPath(import.meta.url));
const mode=process.argv[2]||'stills';
if(!['stills','preview','sample','final'].includes(mode))throw new Error('Choose stills, preview, sample, or final');
execFileSync('python3',[path.join(root,'contract.py'),'--timeline'],{stdio:'inherit'});
await fs.access(path.join(root,'public/master.wav'));
const url=await bundle({entryPoint:path.join(root,'src/Film.tsx'),publicDir:path.join(root,'public'),outDir:path.join(root,'.bundle')});
const base={serveUrl:url,id:'StandaloneReel',browserExecutable:chromium.executablePath()};
const composition=await selectComposition(base);
const tl=JSON.parse(await fs.readFile(path.join(root,'src/timeline.json'),'utf8'));
if(mode==='stills'){
 const frames=new Map([[0,'opening'],[Math.max(0,composition.durationInFrames-12),'closing']]);
 for(let i=0;i<tl.scenes.length;i++){
  const s=tl.scenes[i];frames.set(Math.round((s.start+(s.end-s.start)*.65)*30),`scene-${i+1}`);
  if(i>0)for(const delta of [-.15,.15,.6])frames.set(Math.max(0,Math.round((s.start+delta)*30)),`cut-${i+1}-${delta}`);
 }
 for(const [frame,name] of frames){await renderStill({...base,composition,frame,output:path.join(root,`reviews/${name}.png`)});console.log('Still',name,frame);}
}else{
 const rough=mode==='preview',sample=mode==='sample';let last=-1;
 const raw=path.join(root,`out/${mode}-master.mp4`);
 await renderMedia({...base,composition,codec:'h264',crf:rough?25:18,scale:rough?.5:1,audioCodec:'aac',audioBitrate:'192k',pixelFormat:'yuv420p',concurrency:4,...(sample?{frameRange:[0,Math.min(59,composition.durationInFrames-1)]}:{}),outputLocation:raw,onProgress:p=>{const n=Math.floor(p.progress*10);if(n!==last){last=n;console.log(`${n*10}%`);}}});
 const info=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=pix_fmt,color_range,color_space','-of','json',raw],{encoding:'utf8'})).streams[0];
 const matrix={bt470bg:'bt601',smpte170m:'bt601',bt709:'bt709'}[info.color_space];
 const range={pc:'full',tv:'tv'}[info.color_range];
 if(!matrix||!range)throw new Error(`Inspect encoder color metadata before conversion: ${JSON.stringify(info)}`);
 const target=path.join(root,`out/${mode==='final'?'reel':mode}.mp4`);
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',raw,'-vf',`scale=in_range=${range}:out_range=tv:in_color_matrix=${matrix}:out_color_matrix=bt709,format=yuv420p`,'-c:v','libx264','-preset','medium','-crf',rough?'25':'18','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','copy','-movflags','+faststart',target],{stdio:'inherit'});
 const hash = data => createHash('sha256').update(data).digest('hex');
 const inputs={};for(const file of ['project.json','src/Film.tsx','src/timeline.json','public/master.wav'])inputs[file]=hash(await fs.readFile(path.join(root,file)));
 await fs.writeFile(target.replace(/\.mp4$/,'.render.json'),JSON.stringify({mode,inputs,videoSha256:hash(await fs.readFile(target))},null,2));
 console.log('Rendered',target);
}
