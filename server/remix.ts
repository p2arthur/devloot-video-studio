import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { artifacts, config } from './config';
import { inputHash } from './timeline';
import { defaultMusicSettings } from '../shared/music';
import { musicMixFilter } from './music';
import { run } from './process';
import type { Project, ExportArtifact } from '../shared/types';

/** Reuse picture only when every rendering input except the soundtrack is unchanged. */
export function canRemix(p: Project, artifact: ExportArtifact, manifest: any) {
  if (artifact.mode !== 'final' || manifest.mode !== 'final' || !p.voice || manifest.voiceKey !== p.voice.key || Math.abs(artifact.duration-p.voice.duration) > .15) return false;
  if (!manifest.settings || !manifest.music || !manifest.output) return false;
  const previousMusic = manifest.music.asset || undefined;
  return artifact.inputHash === inputHash({ ...p, settings: { ...p.settings, music: manifest.settings.music }, music: previousMusic });
}
export async function remixExistingVideo(p: Project, progress: (value:number,message:string)=>void): Promise<ExportArtifact | undefined> {
  for (const previous of p.exports.filter(e=>e.mode==='final')) {
    let manifest: any;
    try { manifest=JSON.parse(await readFile(path.join(artifacts,previous.manifest),'utf8')); await access(path.join(artifacts,previous.video)); } catch { continue; }
    if (!canRemix(p,previous,manifest)) continue;
    const id=randomUUID(),relative=`${p.id}/exports/${id}`,dir=path.join(artifacts,relative);
    await mkdir(dir,{recursive:true});
    const settings=p.settings.music || defaultMusicSettings;
    const withMusic=!!p.music && settings.enabled;
    const duration=Math.ceil(p.voice!.duration*30)/30;
    progress(65,'Updating the soundtrack while preserving the exact video frames');
    const args=['-hide_banner','-loglevel','error','-y','-i',path.join(artifacts,previous.video),'-i',path.join(artifacts,p.voice!.audio)];
    if (withMusic) args.push('-stream_loop','-1','-i',path.join(artifacts,p.music!.audio),'-filter_complex',musicMixFilter(duration,settings,'1:a','2:a'),'-map','0:v:0','-map','[a]');
    else args.push('-map','0:v:0','-map','1:a:0','-af','apad');
    args.push('-c:v','copy','-c:a','aac','-b:a','160k','-t',String(duration),'-movflags','+faststart','video.mp4');
    await run(config.ffmpeg,args,dir);
    const probe=JSON.parse(await run(config.ffprobe,['-v','error','-show_streams','-show_format','-of','json','video.mp4'],dir));
    if (!probe.streams.some((s:any)=>s.codec_type==='video' && s.width===1080 && s.height===1920) || !probe.streams.some((s:any)=>s.codec_type==='audio') || Math.abs(Number(probe.format.duration)-p.voice!.duration)>.15) throw new Error('Music remix failed media verification.');
    const oldDir=path.dirname(path.join(artifacts,previous.video));
    await Promise.all([
      ...['captions.srt','captions.vtt','opening.png','frame.png',...(manifest.repoOpening ? ['repo-opening.png'] : [])].map(f=>copyFile(path.join(oldDir,f),path.join(dir,f))),
      ...(previous.cover ? [copyFile(path.join(artifacts,previous.cover),path.join(dir,'cover.jpg'))] : []),
    ]);
    await run(config.ffmpeg,['-hide_banner','-loglevel','error','-y','-i','video.mp4','-t','8','-c','copy','opening-preview.mp4'],dir);
    const fingerprint=inputHash(p);
    await writeFile(path.join(dir,'manifest.json'),JSON.stringify({ ...manifest,inputHash:fingerprint,settings:p.settings,music:{applied:withMusic,asset:p.music || null,settings},audioRemixOf:previous.id },null,2));
    progress(100,'Soundtrack updated; original picture and captions preserved');
    return {id,mode:'final',video:`${relative}/video.mp4`,srt:`${relative}/captions.srt`,vtt:`${relative}/captions.vtt`,manifest:`${relative}/manifest.json`,openingPreview:`${relative}/opening-preview.mp4`,...(previous.cover ? {cover:`${relative}/cover.jpg`} : {}),duration:p.voice!.duration,createdAt:new Date().toISOString(),inputHash:fingerprint};
  }
}
