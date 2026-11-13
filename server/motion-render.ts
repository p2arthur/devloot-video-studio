import { createWriteStream } from 'node:fs';
import { access, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { chromium } from 'playwright';
import type { ReelMedia, ReelProps } from '../motion/composition';
import { motionRaw, motionSource, motionWords, type MotionAsset, type MotionCandidate, type MotionExport, type MotionRequest } from '../shared/motion';
import type { Scene } from '../shared/types';
import { localVoiceDefaults } from '../shared/voice';
import { artifacts, config, root } from './config';
import { generateLocalVoice } from './local-voice';
import { captureMotionExcerpt, captureMotionReadme } from './motion-readme';
import { run } from './process';
import { draftTimeline, hash, readableCaptions, subtitles } from './timeline';

const fps = 30;
const maxAssetBytes = 36 * 1024 * 1024;
const maxClipSeconds = 45;
const renderUrl = (file: string) => `http://127.0.0.1:${config.port}/artifacts/${file.split('/').map(encodeURIComponent).join('/')}`;

async function downloadMotionAsset(candidate: MotionCandidate, asset: MotionAsset) {
  const signal = AbortSignal.timeout(45_000);
  const response = await fetch(motionRaw(candidate, asset), { redirect: asset.githubAttachment ? 'manual' : 'error', signal });
  if (!asset.githubAttachment || response.status !== 302) return response;
  const location = response.headers.get('location');
  const target = location && new URL(location);
  if (!target || target.protocol !== 'https:' || target.host !== 'github-production-user-asset-6210df.s3.amazonaws.com') {
    throw new Error(`GitHub returned an unexpected attachment location for ${asset.label}.`);
  }
  return fetch(target, { redirect: 'error', signal });
}

async function fetchAsset(candidate: MotionCandidate, asset: MotionAsset, withPoster: boolean): Promise<ReelMedia> {
  if (asset.sourceView === 'readme') {
    const readme = await captureMotionReadme(candidate);
    return { src: renderUrl(readme.relative), label: asset.label, aspectRatio: 1080 / readme.height, sourceView: 'readme', pixelWeight: asset.pixelWeight };
  }
  if (asset.sourceView) {
    const excerpt = await captureMotionExcerpt(candidate, asset, asset.sourceView);
    return { src: renderUrl(excerpt), label: asset.label, aspectRatio: 1080 / 630, sourceView: 'excerpt', pixelWeight: asset.pixelWeight };
  }
  const isClip = /\.(mp4|gif|webm)$/i.test(asset.path);
  const source = asset.githubAttachment?.id ?? asset.path;
  const key = hash(asset.crop ? { path: source, maxClipSeconds: isClip ? maxClipSeconds : undefined, crop: asset.crop }
    : isClip ? { path: source, maxClipSeconds } : source).slice(0, 16);
  const relative = `motion/${candidate.id}/media/${candidate.commit}/${key}.${isClip ? 'mp4' : 'jpg'}`;
  const file = path.join(artifacts, relative);
  try {
    await access(file);
  } catch {
    await mkdir(path.dirname(file), { recursive: true });
    const download = `${file}.download`;
    const normalized = `${file}.tmp`;
    try {
      const response = await downloadMotionAsset(candidate, asset);
      if (!response.ok || !response.body) throw new Error(`GitHub could not serve ${asset.label} (${response.status}).`);
      let received = 0;
      await pipeline(Readable.fromWeb(response.body as ReadableStream<Uint8Array>), new Transform({ transform(chunk, _encoding, done) {
        received += chunk.length;
        done(received > maxAssetBytes ? new Error(`${asset.label} exceeds the 36 MB source limit.`) : null, chunk);
      } }), createWriteStream(download));
      const format = isClip ? ['-t', String(maxClipSeconds), '-r', String(fps), '-c:v', 'libx264', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-f', 'mp4'] : ['-frames:v', '1', '-q:v', '2', '-f', 'image2'];
      const crop = asset.crop;
      if (crop && (!Object.values(crop).every(Number.isSafeInteger) || crop.x < 0 || crop.y < 0 || crop.width < 2 || crop.height < 2)) {
        throw new Error(`${asset.label} has an invalid source crop.`);
      }
      const cropFilter = crop ? `crop=${crop.width}:${crop.height}:${crop.x}:${crop.y}:exact=1,` : '';
      await run(config.ffmpeg, ['-v', 'error', '-y', '-protocol_whitelist', 'file,pipe', '-i', download, '-map', '0:v:0', '-an', '-sn', '-dn', '-vf', cropFilter + "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1", ...format, normalized]);
      await rename(normalized, file);
    } finally {
      await Promise.all([rm(download, { force: true }), rm(normalized, { force: true })]);
    }
  }
  const { streams: [picture], format } = JSON.parse(await run(config.ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', file]));
  if (!picture?.width || !picture?.height) throw new Error(`${asset.label} has no usable picture.`);
  const media: ReelMedia = { src: renderUrl(relative), label: asset.label, aspectRatio: picture.width / picture.height, pixelCrop: asset.pixelCrop, pixelWeight: asset.pixelWeight };
  if (isClip) {
    const duration = Number(format?.duration);
    if (!Number.isFinite(duration) || duration < 0.25) throw new Error(`${asset.label} has no usable video.`);
    media.frames = Math.round(duration * fps);
    if (withPoster) {
      const poster = relative.replace(/\.mp4$/, '-poster.jpg');
      const destination = path.join(artifacts, poster);
      try { await access(destination); } catch {
        await run(config.ffmpeg, ['-v', 'error', '-y', '-ss', String(Math.min(1.25, duration / 2)), '-i', file, '-frames:v', '1', '-q:v', '2', destination]);
      }
      media.poster = renderUrl(poster);
    }
  }
  return media;
}

async function motionTap(pixel: boolean) {
  const relative = pixel ? 'motion/pixel-tick-v1.wav' : 'motion/paper-tap-v1.wav';
  const file = path.join(artifacts, relative);
  try { await access(file); } catch {
    const signal = pixel
      ? 'aevalsrc=0.55*(sin(2*PI*440*t)+0.3*sin(2*PI*880*t)+0.16*sin(2*PI*1320*t))*exp(-42*t):s=48000:d=0.14'
      : 'aevalsrc=0.65*(sin(2*PI*174*t)+0.25*sin(2*PI*550*t))*exp(-58*t):s=48000:d=0.14';
    await run(config.ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', signal, '-c:a', 'pcm_s16le', file]);
  }
  return renderUrl(relative);
}

let bundleLocation: Promise<string> | undefined;
function reelBundle() {
  bundleLocation ??= bundle({ entryPoint: path.join(root, 'motion/index.tsx'), publicDir: null, enableCaching: false })
    .catch(error => { bundleLocation = undefined; throw error; });
  return bundleLocation;
}

export async function renderMotionReel(candidate: MotionCandidate, request: MotionRequest, jobId: string, progress: (value: number, message: string) => void): Promise<MotionExport> {
  const relative = `motion/${candidate.id}/exports/${jobId}`;
  const dir = path.join(artifacts, relative);
  await mkdir(dir, { recursive: true });
  progress(8, 'Preparing pinned repository footage');
  const media: ReelMedia[] = [];
  const editorial = request.style === 'paper-cut';
  const pixel = request.style === 'pixel-cut';
  for (const asset of candidate.assets) media.push(await fetchAsset(candidate, asset, editorial));
  const readme = request.style === 'scroll-and-demo' ? await captureMotionReadme(candidate) : undefined;

  const scenes: Scene[] = candidate.beats.map((beat, index) => ({ id: `beat-${index + 1}`, title: beat.headline, sectionId: `beat-${index + 1}`, narration: request.narration[index], evidence: beat.evidence, motion: 'hold' }));
  const voice = request.narrated ? await generateLocalVoice({ id: `motion/${candidate.id}`, scenes,
    settings: { ...localVoiceDefaults, provider: 'manual', model: '', brand: '', accent: candidate.color, targetSeconds: 30 } }, message => progress(28, message), 0) : undefined;
  const spokenDuration = voice?.duration ?? Math.max(22, motionWords(request.narration) / 2.65);
  const frames = Math.ceil((spokenDuration + 0.85) * fps);
  const timeline = voice ?? draftTimeline(scenes, spokenDuration);
  const captions = voice ? readableCaptions(voice.captions, spokenDuration) : timeline.captions;
  const beats = candidate.beats.map((beat, index) => ({
    label: beat.label, headline: beat.headline, evidence: beat.evidence, editorial: beat.editorial,
    start: Math.round(timeline.timings[index].start * fps),
    end: index === candidate.beats.length - 1 ? frames : Math.round(timeline.timings[index].end * fps),
    media: beat.assets.map(asset => {
      const shot = media[asset];
      return shot.frames ? { ...shot, offset: Math.min(shot.frames - 1, Math.round((beat.clipStart ?? 0) * fps)) } : shot;
    }),
  }));
  if (beats.some(beat => beat.end - beat.start < beat.media.length)) throw new Error('A beat has no usable duration. Give each beat a complete spoken line.');
  const tap = (editorial || pixel) && voice ? await motionTap(pixel) : undefined;
  const props: ReelProps = { style: request.style, name: candidate.name, repo: candidate.repo, color: candidate.color, credits: candidate.credits,
    pixelFullFrame: candidate.pixelFullFrame,
    beats, captions, frames, audio: voice ? renderUrl(voice.audio) : undefined, tap, readme: readme && { src: renderUrl(readme.relative), height: readme.height } };

  progress(43, 'Preparing the Remotion composition');
  const serveUrl = await reelBundle();
  const browserExecutable = chromium.executablePath();
  const composition = await selectComposition({ serveUrl, id: 'MotionReel', inputProps: props, browserExecutable });
  const temporary = path.join(dir, 'rendering.mp4');
  const final = path.join(dir, 'video.mp4');
  try {
    let last = 0;
    await renderMedia({ serveUrl, composition, inputProps: props, browserExecutable, codec: 'h264', audioCodec: 'aac', muted: !voice,
      outputLocation: temporary, concurrency: editorial || request.style === 'scroll-and-demo' ? 2 : 3, timeoutInMilliseconds: 60_000,
      x264Preset: 'fast', imageFormat: 'jpeg', jpegQuality: 91,
      onProgress: ({ progress: fraction }) => {
        const percent = Math.floor(fraction * 46) + 47;
        if (percent > last) { last = percent; progress(percent, 'Rendering the vertical reel'); }
      },
    });
    progress(96, 'Checking the MP4 and writing the source manifest');
    const { streams, format } = JSON.parse(await run(config.ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', temporary]));
    const video = streams.find((stream: { codec_type: string }) => stream.codec_type === 'video');
    const audio = streams.some((stream: { codec_type: string }) => stream.codec_type === 'audio');
    const duration = Number(format?.duration);
    if (video?.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== '30/1' || audio !== !!voice || !Number.isFinite(duration) || Math.abs(duration - frames / fps) > 0.15) {
      throw new Error('The MP4 did not pass its dimensions, timing or audio check.');
    }
    await Promise.all([
      run(config.ffmpeg, ['-v', 'error', '-y', '-ss', '0.6', '-i', temporary, '-frames:v', '1', '-q:v', '2', path.join(dir, 'cover.jpg')]),
      writeFile(path.join(dir, 'captions.srt'), subtitles(captions, 'srt')),
      writeFile(path.join(dir, 'manifest.json'), JSON.stringify({
        style: request.style, repository: candidate.repo, commit: candidate.commit, readme,
        ctaPosition: candidate.ctaPosition ?? 'end',
        framing: pixel && candidate.pixelFullFrame ? 'Full-frame demos with overlaid captions' : undefined,
        soundDesign: tap ? (pixel ? 'Original synthesized pixel ticks' : 'Original synthesized paper taps') : undefined,
        branding: pixel ? {
          source: 'devloot-core/client/public',
          assets: ['devloot_mascot_white.svg', 'community-world-pixels.svg'],
          map: 'Static artwork, without visitor data',
          crow: { source: 'DevLoot Humble Beginnings / Pioneer sticker', frames: 'assets/branding/devloot-crow-stop-motion/manifest.json' },
        } : undefined,
        license: motionSource(candidate, candidate.license), credits: candidate.credits,
        assets: candidate.assets.map(asset => ({
          ...asset,
          source: asset.githubAttachment ? motionRaw(candidate, asset) : motionSource(candidate,
            typeof asset.sourceView === 'object' ? `${asset.path}#L${asset.sourceView.from}-L${asset.sourceView.to}` : asset.path),
          ...(asset.githubAttachment && { issueUrl: `https://github.com/${candidate.repo}/issues/${asset.githubAttachment.issue}` }),
        })),
        beats: candidate.beats.map((beat, index) => ({ ...beat, narration: request.narration[index], source: motionSource(candidate, beat.source), start: beats[index].start / fps, end: beats[index].end / fps })),
        captions: voice ? 'Measured local alignment' : 'Estimated for a silent draft', narrated: !!voice, output: { width: video.width, height: video.height, fps, duration },
      }, null, 2)),
    ]);
    await rename(temporary, final);
    return { video: `${relative}/video.mp4`, cover: `${relative}/cover.jpg`, subtitles: `${relative}/captions.srt`, manifest: `${relative}/manifest.json`, duration, narrated: !!voice, narration: request.narration, style: request.style };
  } finally {
    await rm(temporary, { force: true });
  }
}
