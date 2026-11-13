import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { config } from '../server/config';
import { musicLibrary } from '../shared/music-library';
import { run } from '../server/process';
await mkdir(config.musicLibraryPath, { recursive: true });
const results = await Promise.allSettled(musicLibrary.map(async track => {
  const file = path.join(config.musicLibraryPath, track.file);
  let bytes: Buffer;
  try { bytes = await readFile(file); } catch {
    if (!track.downloadUrl) throw new Error(`Download ${track.title} from ${track.sourceUrl} and save it to ${file}, then rerun setup:music.`);
    const response = await fetch(track.downloadUrl, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`${track.title}: download returned ${response.status}.`);
    bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 30 * 1024 * 1024) throw new Error(`${track.title}: invalid download size.`);
    await writeFile(file, bytes);
  }
  const probe = JSON.parse(await run(config.ffprobe, ['-v','error','-show_streams','-show_format','-of','json',file]));
  const duration = Number(probe.format?.duration);
  if (!probe.streams.some((s: any) => s.codec_type === 'audio') || !Number.isFinite(duration) || duration < 60 || duration > 1200) throw new Error(`${track.title}: invalid audio.`);
  const record = { ...track, duration, sha256: createHash('sha256').update(bytes).digest('hex'), acquiredAt: new Date().toISOString(), licenseCertificateUrl: `https://pixabay.com/music/${track.pixabayId}/license/` };
  await writeFile(file+'.json', JSON.stringify(record, null, 2));
  console.log(`${track.title} — ${duration.toFixed(1)}s — ready`);
  return record;
}));
const failures = results.filter(r => r.status === 'rejected');
if (failures.length) { for (const f of failures) console.error(f.reason.message); process.exitCode = 1; }
