import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { config, artifacts } from './config';
import { run } from './process';
import type { SceneVisual } from '../shared/types';

export const visualUploadLimit = 80 * 1024 * 1024;
export async function importVisual(projectId: string, name: string, sourceNote: string, bytes: Buffer): Promise<SceneVisual> {
  if (!bytes.length || bytes.length > visualUploadLimit) throw new Error('Choose an image or video up to 80 MB.');
  const extension = path.extname(name).toLowerCase();
  if (!['.mp4','.mov','.webm','.png','.jpg','.jpeg'].includes(extension)) throw new Error('Use MP4, MOV, WebM, PNG, or JPEG.');
  const hash = createHash('sha256').update(bytes).digest('hex');
  const relative = `${projectId}/visuals/${hash}-${randomUUID()}`;
  const directory = path.join(artifacts, relative);
  await mkdir(directory, { recursive: true });
  try {
    const input = path.join(directory, `source${extension}`);
    await writeFile(input, bytes);
    const probe = JSON.parse(await run(config.ffprobe, ['-v','error','-protocol_whitelist','file,pipe','-show_streams','-show_format','-of','json',input]));
    const stream = probe.streams.find((s: any) => s.codec_type === 'video');
    const still = ['.png','.jpg','.jpeg'].includes(extension);
    const duration = still ? 15 : Number(probe.format.duration);
    if (!stream || stream.width < 1 || stream.height < 1 || stream.width > 8192 || stream.height > 8192 || !Number.isFinite(duration) || duration < 0.2 || duration > 90) throw new Error('Use a readable image or video between 0.2 and 90 seconds, at most 8192 pixels per side.');
    await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-protocol_whitelist','file,pipe',...(still ? ['-loop','1'] : []),'-i',input,'-an','-vf','scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x0d1117,setsar=1,fps=30','-t',String(duration),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-threads','2','-movflags','+faststart',path.join(directory,'visual.mp4')]);
    return { file: `${relative}/visual.mp4`, hash, name: name.slice(0,200), sourceNote, duration };
  } catch (error) { await rm(directory, { recursive: true, force: true }); throw error; }
}
