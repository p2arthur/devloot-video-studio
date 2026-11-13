import { access, copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { chromium } from 'playwright';
import { artifacts, config } from '../server/config';
import { generateLocalVoice } from '../server/local-voice';
import { selectMusicForVideo } from '../server/music-selection';
import { musicMixFilter } from '../server/music';
import { run } from '../server/process';
import { subtitles } from '../server/timeline';
import { localVoiceDefaults } from '../shared/voice';
import type { Caption, Project, WordTiming } from '../shared/types';
import type { ReelMedia, ReelProps } from '../motion/composition';

const mode = process.argv[2] ?? 'prepare';
const only = process.argv[3];
const directory = path.resolve(process.argv[4] ?? 'data/exports/instagram-2026-11-13-pixel-four');
const planPath = path.join(directory, 'plan.json');
const plan = JSON.parse(await readFile(planPath, 'utf8'));
const fps = 30, frames = 1350, speechSeconds = 44.2;
const sourceUrl = (file: string) => `http://127.0.0.1:${config.port}/artifacts/${file.split('/').map(encodeURIComponent).join('/')}`;
const exists = (file: string) => access(file).then(() => true, () => false);
const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function shortCaptions(input: Caption[]): Caption[] {
  const words = input.flatMap(cue => cue.words ?? []);
  const groups: WordTiming[][] = [];
  for (let i = 0; i < words.length;) {
    const group: WordTiming[] = [];
    while (i < words.length && group.length < 4) {
      const word = words[i];
      if (group.length && (group.map(w => w.text).join(' ').length + 1 + word.text.length > 28 || word.start - group.at(-1)!.end > .4)) break;
      group.push(word); i++;
      if (/[.!?]$/.test(word.text)) break;
    }
    groups.push(group);
  }
  return groups.map((group, i) => ({ text: group.map(w => w.text).join(' '), start: group[0].start,
    end: Math.min(groups[i + 1]?.[0].start ?? speechSeconds + .2, Math.max(group.at(-1)!.end + .16, group[0].start + .45)), words: group }));
}

const serveUrl = mode === 'prepare' ? undefined : await bundle({ entryPoint: path.resolve('motion/index.tsx'), publicDir: null, enableCaching: false });
for (const item of plan.posts.filter((p: any) => !only || only === p.id)) {
  const folder = path.join(directory, item.id);
  await mkdir(folder, { recursive: true });
  const { export: previousExport, ...recipe } = item;
  const key = fingerprint({ item: recipe, renderer: 'pixel-trends-v1', frames });
  let production: any;
  const productionPath = path.join(folder, 'production.json');
  try { const saved = JSON.parse(await readFile(productionPath, 'utf8')); if (saved.key === key) production = saved; } catch { /* new or revised recipe */ }
  if (!production) {
    if (item.beats.at(-1).narration !== plan.callToAction || /follow for|comment .+DM/i.test(item.beats.map((b: any) => b.narration).join(' '))) throw new Error('The batch must contain only its requested closing CTA.');
    const now = new Date().toISOString();
    const project: Project = { id: `pixel-trends-20261113/${item.id}`, title: item.name, revision: 1, createdAt: now, updatedAt: now,
      repository: { owner: item.repo.split('/')[0], name: item.repo.split('/')[1], url: `https://github.com/${item.repo}`, description: item.beats[0].narration,
        stars: item.trend.stars, license: item.license, commit: item.commit, importedAt: now, readmePath: item.readmePath, sections: [], warnings: [] },
      scenes: item.beats.map((b: any, i: number) => ({ id: `beat-${i + 1}`, title: b.headline, narration: b.narration, sectionId: 'source', evidence: b.evidence.map((e: any) => e.excerpt).join('\n'), motion: 'hold' })),
      settings: { ...localVoiceDefaults, provider: 'manual', model: '', brand: 'devloot.xyz', accent: item.color, targetSeconds: 45, music: { enabled: true, selection: 'auto', volumeDb: -18, ducking: true } },
      captures: {}, exports: [], scriptOrigin: 'Source-checked pixel-style batch; live trends CTA requested by user' };
    const original = await generateLocalVoice(project, message => console.log(`${item.id}: ${message}`), 0);
    const tempo = original.duration / speechSeconds;
    if (tempo < .8 || tempo > 1.25) throw new Error(`${item.id}: ${original.duration.toFixed(2)} seconds needs an unnatural ${tempo.toFixed(2)} tempo. Revise the script.`);
    const relative = `${project.id}/production/narration-45.wav`;
    await mkdir(path.dirname(path.join(artifacts, relative)), { recursive: true });
    await run(config.ffmpeg, ['-v', 'error', '-y', '-i', path.join(artifacts, original.audio), '-af', `atempo=${tempo},apad,atrim=duration=45`, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', path.join(artifacts, relative)]);
    const scaled = original.captions.map(c => ({ ...c, start: c.start / tempo, end: c.end / tempo, words: c.words?.map(w => ({ ...w, start: w.start / tempo, end: w.end / tempo })) }));
    const captions = shortCaptions(scaled);
    const timings = original.timings.map(t => ({ ...t, start: t.start / tempo, end: t.end / tempo }));
    const chosen = await selectMusicForVideo(project);
    if (!chosen.music) throw new Error('Automatic soundtrack selection returned no installed track.');
    const media: ReelMedia[] = [];
    for (const [index, asset] of item.assets.entries()) {
      const source = path.join(directory, 'research', item.repo.replace('/', '--'), 'media', path.basename(asset.path));
      if (!await exists(source)) throw new Error(`Missing reviewed source ${source}`);
      const normalized = `${project.id}/production/media-${index}.${asset.clip ? 'mp4' : 'jpg'}`;
      const target = path.join(artifacts, normalized);
      if (!await exists(target)) await run(config.ffmpeg, ['-v', 'error', '-y', '-i', source, '-map', '0:v:0', '-an', '-vf', "scale='min(1600,iw)':'min(1200,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
        ...(asset.clip ? ['-r', '30', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'] : ['-frames:v', '1', '-q:v', '2']), target]);
      const probe = JSON.parse(await run(config.ffprobe, ['-v', 'error', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', target]));
      const picture = probe.streams[0];
      media.push({ src: sourceUrl(normalized), label: asset.label, aspectRatio: picture.width / picture.height,
        ...(asset.clip ? { frames: Math.floor(Number(probe.format.duration) * fps) } : { sourceView: 'excerpt' as const }) });
    }
    const beats = item.beats.map((b: any, index: number) => ({ label: b.label, headline: b.headline, evidence: b.evidence.map((e: any) => e.excerpt).join('\n'),
      start: Math.round(timings[index].start * fps), end: index === item.beats.length - 1 ? frames : Math.round(timings[index].end * fps),
      media: b.assets.map((i: number) => {
        const shot = media[i];
        // Hold a sufficiently long segment; never wrap the source clip inside a spoken beat.
        const beatFrames = Math.round((timings[index].end - timings[index].start) * fps);
        return shot.frames ? { ...shot, offset: Math.max(0, Math.min(Math.round(b.clipStart * fps), shot.frames - beatFrames - 1)) } : shot;
      }) }));
    const props: ReelProps = { style: 'pixel-cut', name: item.name, repo: item.repo, color: item.color, credits: item.credits, pixelFullFrame: false,
      beats, captions, frames, audio: sourceUrl(relative), closingBanner: item.closingBanner };
    production = { key, project: chosen, originalVoice: original, tempo, speechSeconds, timings, props, preparedAt: new Date().toISOString() };
    await writeFile(productionPath, JSON.stringify(production, null, 2));
    await writeFile(path.join(folder, 'props.json'), JSON.stringify(props, null, 2));
    await writeFile(path.join(folder, 'captions.srt'), subtitles(captions, 'srt'));
    await writeFile(path.join(folder, 'caption.txt'), item.caption + '\n');
    console.log(`${item.id}: voice ${original.duration.toFixed(2)}s → 44.2s; ${chosen.music.name}; ${chosen.music.decision?.method}`);
  }
  if (mode === 'prepare') continue;
  const props: ReelProps = production.props;
  const browserExecutable = chromium.executablePath();
  const composition = await selectComposition({ serveUrl: serveUrl!, id: 'MotionReel', inputProps: props, browserExecutable });
  if (mode === 'stills') {
    for (const frame of [15, 60, props.beats[2].start + 45, props.beats[4].start + 45, 1325]) {
      await renderStill({ serveUrl: serveUrl!, composition, inputProps: props, browserExecutable, frame, imageFormat: 'jpeg', output: path.join(folder, `review-${frame}.jpg`) });
    }
    console.log(`${item.id}: representative frames ready`);
    continue;
  }
  const renderKey = fingerprint({ props, renderer: await readFile(path.resolve('motion/pixel-cut.tsx'), 'utf8') });
  const raw = path.join(folder, `picture-and-voice-${renderKey.slice(0, 16)}.mp4`);
  if (!await exists(raw)) {
    let last = -1;
    await renderMedia({ serveUrl: serveUrl!, composition, inputProps: props, browserExecutable, codec: 'h264', audioCodec: 'aac', outputLocation: raw + '.rendering.mp4',
      concurrency: 3, x264Preset: 'fast', imageFormat: 'jpeg', jpegQuality: 93, timeoutInMilliseconds: 60000,
      onProgress: ({ progress }) => { const value = Math.floor(progress * 4) * 25; if (value > last) { last = value; console.log(`${item.id}: rendered ${value}%`); } } });
    await rename(raw + '.rendering.mp4', raw);
  }
  const final = path.join(directory, `${item.id}-pixel-45s.mp4`);
  const project: Project = production.project;
  await run(config.ffmpeg, ['-v', 'error', '-y', '-i', raw, '-stream_loop', '-1', '-i', path.join(artifacts, project.music!.audio),
    '-filter_complex', musicMixFilter(45, project.settings.music!, '0:a:0', '1:a:0'), '-map', '0:v:0', '-map', '[a]',
    '-vf', 'trim=start_frame=1,setpts=PTS-STARTPTS,tpad=start=1:start_mode=clone', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', '45', '-movflags', '+faststart', final]);
  const probe = JSON.parse(await run(config.ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', final]));
  const video = probe.streams.find((s: any) => s.codec_type === 'video'), audio = probe.streams.find((s: any) => s.codec_type === 'audio');
  if (video.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== '30/1' || Number(video.nb_frames) !== frames || !audio || Math.abs(Number(probe.format.duration) - 45) > .05) throw new Error(`${item.id}: MP4 verification failed`);
  if (props.captions.some(c => c.start < 0 || c.end > 45 || c.end <= c.start)) throw new Error(`${item.id}: invalid caption boundary`);
  await run(config.ffmpeg, ['-v', 'error', '-xerror', '-i', final, '-f', 'null', '-']);
  await copyFile(final, path.join(folder, 'reel.mp4'));
  await run(config.ffmpeg, ['-v', 'error', '-y', '-ss', '0.6', '-i', final, '-frames:v', '1', path.join(folder, 'cover.jpg')]);
  const sha256 = createHash('sha256').update(await readFile(final)).digest('hex');
  await writeFile(path.join(folder, 'manifest.json'), JSON.stringify({ ...item, output: { file: final, width: 1080, height: 1920, fps, duration: 45, frames, sha256 },
    voice: { provider: 'voicestudio', name: 'Puck', alignment: production.originalVoice.alignmentEngine, originalDuration: production.originalVoice.duration, tempo: production.tempo, spokenSeconds: speechSeconds },
    music: project.music, subtitleTreatment: 'Four words / 28 characters maximum; measured word timings; stable phrases with coral emphasis',
    style: 'Existing Pixel Cut, original framed layout with crow and map; custom live-trends closing card', verifiedAt: new Date().toISOString(), schedulingStatus: 'prepared only; not scheduled' }, null, 2));
  item.export = { file: final, sha256, duration: 45, status: 'rendered; media verification passed; visual review pending' };
  plan.status = plan.posts.every((p: any) => p.export) ? 'all four rendered; visual review pending; not scheduled' : 'rendering; not scheduled';
  if (mode !== 'render-only') await writeFile(planPath, JSON.stringify(plan, null, 2));
  console.log(`${item.id}: finished and verified ${final}`);
}
