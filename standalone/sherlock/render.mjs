import path from 'node:path';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderMedia,renderStill} from '@remotion/renderer';
import {chromium} from 'playwright';
const root=path.dirname(fileURLToPath(import.meta.url));
const mode=process.argv[2]||'stills';
const url=await bundle({entryPoint:path.join(root,'src/Film.tsx'),publicDir:path.join(root,'public'),outDir:path.join(root,'.bundle')});
const base={serveUrl:url,id:'SherlockStandalone',browserExecutable:chromium.executablePath()};
const composition=await selectComposition(base);
const tl=JSON.parse(await fs.readFile(path.join(root,'src/timeline.json'),'utf8'));
if(mode==='stills'){
 for(let i=0;i<tl.scenes.length;i++){
  const frame=Math.round((tl.scenes[i].start+Math.min(3.8,(tl.scenes[i].end-tl.scenes[i].start)*.65))*30);
  await renderStill({...base,composition,frame,output:path.join(root,`reviews/scene-${i+1}.png`)});
  console.log('Still',i+1,frame);
 }
 for(const [i,time] of [0,.35,1,tl.scenes[4].start-.15,tl.scenes[4].start+.15,tl.scenes[4].start+.6,tl.duration-.4].entries()){
  await renderStill({...base,composition,frame:Math.round(time*30),output:path.join(root,`reviews/check-${i}.png`)});
 }
}else{
 const rough=mode==='rough';let last=-1;
 await renderMedia({...base,composition,codec:'h264',crf:rough?25:18,scale:rough?.5:1,audioCodec:'aac',audioBitrate:'192k',pixelFormat:'yuv420p',concurrency:4,outputLocation:path.join(root,`out/${rough?'sherlock-preview':'sherlock-render-master'}.mp4`),onProgress:p=>{const n=Math.floor(p.progress*10);if(n!==last){last=n;console.log(`${n*10}%`);}}});
 if(!rough)execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',path.join(root,'out/sherlock-render-master.mp4'),'-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','medium','-crf','18','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','copy','-movflags','+faststart',path.join(root,'out/sherlock.mp4')],{stdio:'inherit'});
 console.log('Rendered',composition.durationInFrames,composition.width,composition.height);
}
