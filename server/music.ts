import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile, rename, rm, access } from 'node:fs/promises';
import path from 'node:path';
import { artifacts, config } from './config';
import { run } from './process';
import type { MusicArtifact, MusicSettings, Project } from '../shared/types';
import { fallbackMusicId } from '../shared/music-library';
import { availableMusicTracks, readLibraryTrack } from './music-library';
import { defaultMusicSettings } from '../shared/music';

export const musicUploadLimit = 30 * 1024 * 1024;

/** Startup/import uses a quiet local bed; JEV selects after the narration is known. */
export async function ensureDefaultMusic(p: Project): Promise<Project> {
  if (p.music || p.settings.music?.enabled === false) return p;
  const available = await availableMusicTracks();
  const fallback = available.find(t => t.id === fallbackMusicId) || available[0];
  if (fallback) {
    p.music = await importLibraryMusic(p.id, fallback.id);
    p.settings.music = { ...defaultMusicSettings, ...p.settings.music, selection: 'auto' };
    return p;
  }
  const source = config.defaultMusicPath;
  let data: Buffer;
  try { data = await readFile(source); }
  catch { throw new Error('Default music could not be read. Restore the bundled track or set DEFAULT_MUSIC_PATH, upload another track, or disable music.'); }
  p.music = await importMusic(p.id, path.basename(source), data);
  p.settings.music = { ...defaultMusicSettings, ...p.settings.music };
  return p;
}

export async function importLibraryMusic(projectId: string, id: string): Promise<MusicArtifact> {
  const { track, bytes } = await readLibraryTrack(id);
  return { ...await importMusic(projectId, track.title, bytes), libraryId: track.id, sourceUrl: track.sourceUrl, artist: track.artist, licenseUrl: track.licenseUrl, contentIdRegistered: track.contentIdRegistered };
}

export async function importMusic(projectId: string, name: string, data: Buffer): Promise<MusicArtifact> {
  if (!data.length || data.length > musicUploadLimit) throw new Error('Choose an audio file up to 30 MB.');
  const hash = createHash('sha256').update('music-normalization-v1').update(data).digest('hex');
  const relative = `${projectId}/music/${hash}`;
  const destination = path.join(artifacts, relative);
  const displayName = path.basename(name).slice(0, 200);
  try {
    const saved = JSON.parse(await readFile(path.join(destination, 'artifact.json'), 'utf8')) as MusicArtifact;
    await access(path.join(artifacts, saved.audio));
    return { ...saved, name: displayName };
  } catch { /* New upload or an incomplete old import. */ }
  const parent = path.dirname(destination);
  await mkdir(parent, { recursive: true });
  const temporary = await mkdtemp(path.join(parent, 'upload-'));
  try {
    await writeFile(path.join(temporary, 'source.audio'), data);
    const inputOptions = ['-protocol_whitelist', 'file,pipe', '-format_whitelist', 'mp3,wav,mov,ogg,flac'];
    const probe = JSON.parse(await run(config.ffprobe, ['-v','error',...inputOptions,'-show_streams','-show_format','-of','json','source.audio'], temporary));
    const duration = Number(probe.format?.duration);
    if (!probe.streams?.some((s: any) => s.codec_type === 'audio') || !Number.isFinite(duration) || duration <= 0 || duration > 1200) throw new Error('Choose an audio track between 0 and 20 minutes long.');
    await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y',...inputOptions,'-i','source.audio','-map','0:a:0','-vn','-af','loudnorm=I=-18:TP=-2:LRA=9','-ar','48000','-ac','2','-c:a','aac','-b:a','192k','music.m4a'], temporary);
    const result: MusicArtifact = { name: displayName, audio: `${relative}/music.m4a`, source: `${relative}/source.audio`, hash, duration };
    await writeFile(path.join(temporary, 'artifact.json'), JSON.stringify(result, null, 2));
    try { await rename(temporary, destination); }
    catch (error) {
      // An identical concurrent import may have already finished.
      if (!['EEXIST','ENOTEMPTY'].includes((error as NodeJS.ErrnoException).code || '')) throw error;
      await access(path.join(destination, 'music.m4a'));
    }
    return result;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Choose an audio')) throw error;
    throw new Error('This file could not be decoded. Choose an MP3, WAV, M4A, OGG or FLAC audio track.');
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

/** Music is a quiet bed; speech controls its gain without changing speech timing. */
export function musicMixFilter(duration: number, settings: MusicSettings, voiceInput = '2:a', musicInput = '3:a') {
  const filters = [
    `[${voiceInput}]apad,atrim=duration=${duration},asetpts=PTS-STARTPTS${settings.ducking ? ',asplit=2[voice][sidechain]' : '[voice]'}`,
    `[${musicInput}]atrim=duration=${duration},asetpts=PTS-STARTPTS,volume=${settings.volumeDb}dB[bed]`,
  ];
  if (settings.ducking) filters.push('[bed][sidechain]sidechaincompress=threshold=0.03:ratio=4:attack=15:release=300[ducked]');
  filters.push(`[${settings.ducking ? 'ducked' : 'bed'}]afade=t=in:d=${Math.min(0.8, duration / 3)},afade=t=out:st=${Math.max(0, duration - 1.2)}:d=${Math.min(1.2, duration)}[music]`);
  filters.push('[voice][music]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=false:latency=true[a]');
  return filters.join(';');
}
