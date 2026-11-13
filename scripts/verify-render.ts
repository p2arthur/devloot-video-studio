// Integration check: actual Chromium + FFmpeg, synthetic test audio, no API calls.
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import type { Project } from '../shared/types';
import { instagramFollowCta } from '../shared/script';
const temporary = await mkdtemp(path.join(tmpdir(), 'devloot-render-check-'));
process.env.DATA_DIR = temporary;
const { renderProject } = await import('../server/render');
const { run } = await import('../server/process');
const { config, artifacts } = await import('../server/config');
const { draftTimeline, voiceKey, narration, captionsFromAlignment } = await import('../server/timeline');
const { importMusic } = await import('../server/music');
const { defaultMusicSettings } = await import('../shared/music');
const p: Project = {
  id: 'render-fixture', title: 'Renderer fixture', revision: 1,
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  repository: { owner: 'test', name: 'render-fixture', url: 'https://github.com/test/render-fixture', description: 'Synthetic fixture for renderer verification.', stars: 0, license: null, commit: 'test-revision', importedAt: new Date().toISOString(), readmePath: 'README.md', warnings: ['Synthetic test fixture.'], sections: [{ id: 'overview', title: 'Renderer fixture', text: 'This is a synthetic render test.', html: '<h1>Renderer fixture</h1><p>This is a synthetic render test, not a real repository.</p>' + '<h2>Capture verification</h2><p>Visible source content with motion.</p>'.repeat(12) }] },
  scenes: [{ id: 'intro', sectionId: 'overview', title: 'Intro', narration: 'A local rendering test.', evidence: 'Synthetic fixture', motion: 'scroll' }, { id: 'outro', sectionId: 'overview', title: 'Outro', narration: `Audio and captions stay together. ${instagramFollowCta}`, evidence: 'Synthetic fixture', motion: 'hold' }],
  settings: { provider: 'manual', model: '', voiceId: 'test-voice', voiceModel: 'test-model', brand: 'RENDER VERIFICATION', accent: '#d8f36a', targetSeconds: 55, music: { enabled: false, volumeDb: -18, ducking: true } },
  captures: {}, exports: [], scriptOrigin: 'Synthetic test fixture',
};
try {
  await mkdir(path.join(artifacts, p.id), { recursive: true });
  const draft = await renderProject(p, 'draft', () => {});
  assert.equal(draft.duration, 55);
  const manifest = JSON.parse(await readFile(path.join(artifacts, draft.manifest), 'utf8'));
  assert.equal(manifest.repoOpening.imageUrl, null, 'a README without artwork should use the branded header');
  assert.ok(manifest.repoOpening.seconds >= 1, 'the repository header should hold long enough to read');
  assert.ok(draft.cover, 'the renderer should export a cover for silent drafts');
  assert.ok(manifest.camera[0].endY > manifest.camera[0].startY, 'the scrolling shot must have camera travel');
  assert.equal(manifest.camera.at(-1).startY, manifest.camera.at(-2).endY, 'the final held scene must continue from the last scrolling pass');
  const capture = JSON.parse(await run(config.ffprobe, ['-v','error','-show_streams','-of','json',path.join(artifacts, p.captures.overview)]));
  assert.ok(capture.streams[0].height > 1920, 'scrolling requires a source capture taller than the output');
  const frameHashes = (await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-i',path.join(artifacts, draft.video),'-vf','select=eq(n\\,30)+eq(n\\,120),crop=1080:1000:0:0','-fps_mode','vfr','-f','framemd5','-'])).split('\n').filter(line => line && !line.startsWith('#')).map(line => line.split(',').at(-1)?.trim());
  assert.equal(frameHashes.length, 2);
  assert.notEqual(frameHashes[0], frameHashes[1], 'the README image should actually move between frames');
  const endBanner = path.join(path.dirname(path.join(artifacts, draft.video)), 'follow.png');
  const bannerMatch = await run(config.ffmpeg, ['-v','error','-ss','54','-i',path.join(artifacts, draft.video),'-i',endBanner,'-lavfi','ssim=stats_file=-','-frames:v','1','-f','null','-']);
  assert.ok(Number(/All:([\d.]+)/.exec(bannerMatch)?.[1]) > 0.95, 'the exported video should show the follow banner at the end');
  const audio = `${p.id}/test-audio.wav`;
  await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=440:duration=55','-ar','44100',path.join(artifacts, audio)]);
  p.voice = { key: voiceKey(p), audio, duration: 55, characters: 50, estimatedUsd: 0, ...draftTimeline(p.scenes, 55) };
  // Exercise an old cached artifact: recover exact words from the saved provider response.
  p.voice.captions = p.voice.captions.map(({ words, ...cue }) => cue);
  const characters = [...narration(p.scenes)];
  const alignment = { characters, character_start_times_seconds: characters.map((_, i) => (i / characters.length) ** 1.4 * 55), character_end_times_seconds: characters.map((_, i) => ((i + 1) / characters.length) ** 1.4 * 55) };
  const voiceDir = path.join(artifacts, p.id, 'voice', p.voice.key);
  await mkdir(voiceDir, { recursive: true });
  await writeFile(path.join(voiceDir, 'response.json'), JSON.stringify({ normalized_alignment: alignment }));
  const correctDuration = p.voice.duration;
  p.voice.duration = 54.9;
  await assert.rejects(renderProject(p, 'final', () => {}), /at least 55/);
  p.voice.duration = correctDuration;
  const final = await renderProject(p, 'final', () => {});
  assert.ok(final.cover, 'the renderer should export a cover for final videos');
  const extractedCover = path.join(temporary, 'frame-zero.jpg');
  await run(config.ffmpeg, ['-hide_banner','-loglevel','error','-y','-i',path.join(artifacts, final.video),'-frames:v','1','-q:v','2',extractedCover]);
  assert.deepEqual(await readFile(path.join(artifacts, final.cover)), await readFile(extractedCover), 'the cover should match the first frame of the MP4');
  const finalManifest = JSON.parse(await readFile(path.join(artifacts, final.manifest), 'utf8'));
  assert.deepEqual(finalManifest.timeline.captions.flatMap((c: any) => c.words), captionsFromAlignment(alignment).flatMap(c => c.words), 'cached speech timestamps must drive highlighting without estimating or paying again');
  const exportDir = path.dirname(path.join(artifacts, final.video));
  assert.notDeepEqual(await readFile(path.join(exportDir, 'caption-0-0.png')), await readFile(path.join(exportDir, 'caption-0-1.png')), 'the accent must move between words within the same phrase');
  const probe = JSON.parse(await run(config.ffprobe, ['-v','error','-show_streams','-show_format','-of','json',path.join(artifacts, final.video)]));
  assert.equal(probe.streams.find((s: any) => s.codec_type === 'video').width, 1080);
  assert.equal(probe.streams.find((s: any) => s.codec_type === 'video').height, 1920);
  assert.ok(probe.streams.some((s: any) => s.codec_type === 'audio'));
  assert.ok(Math.abs(Number(probe.format.duration) - 55) < 0.15);
  assert.match(await readFile(path.join(artifacts, final.srt), 'utf8'), /A local rendering/);
  p.exports = [final];
  assert.equal((await renderProject(p, 'final', () => {})).id, final.id, 'unchanged rerender should return its cached artifact');
  const musicSource = path.join(temporary, 'music.wav');
  await run(config.ffmpeg, ['-v','error','-y','-f','lavfi','-i','sine=frequency=1000:duration=0.7',musicSource]);
  p.music = await importMusic(p.id, 'Music test.wav', await readFile(musicSource));
  p.settings.music = { ...defaultMusicSettings };
  const mixed = await renderProject(p, 'final', () => {});
  assert.ok(mixed.cover);
  assert.deepEqual(await readFile(path.join(artifacts, mixed.cover)), await readFile(extractedCover), 'a soundtrack remix should preserve the cover');
  assert.notEqual(mixed.id, final.id);
  assert.equal(p.voice.key, voiceKey(p), 'music must not invalidate narration');
  const mixedManifest = JSON.parse(await readFile(path.join(artifacts, mixed.manifest), 'utf8'));
  assert.equal(mixedManifest.music.applied, true);
  assert.deepEqual(mixedManifest.timeline, finalManifest.timeline, 'mixing must preserve word timing');
  p.exports.unshift(mixed);
  assert.equal((await renderProject(p, 'final', () => {})).id, mixed.id);
  console.log('PASS: scrolling, silent/audio MP4, word highlighting, cached speech alignment, mixed music, preserved word timing, dimensions, duration, subtitles, and cached rerender. No paid services used.');
} finally { await rm(temporary, { recursive: true, force: true }); }
