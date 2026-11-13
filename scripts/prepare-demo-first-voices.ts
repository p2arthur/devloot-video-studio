import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { demoFirstBatch } from '../shared/demo-first-batch';
import { localVoiceDefaults } from '../shared/voice';
import { generateLocalVoice } from '../server/local-voice';
import { selectMusicForVideo } from '../server/music-selection';
import { artifacts } from '../server/config';
import { run } from '../server/process';
import { subtitles } from '../server/timeline';
import type { Project } from '../shared/types';

const production = path.resolve('data/reviews/githubsignals-demo-first-2026-11-11/production');
await mkdir(production, { recursive: true });
for (const item of demoFirstBatch) {
  const folder = path.join(production, item.id);
  await mkdir(folder, { recursive: true });
  const p: Project = {
    id: `demo-first-45/${item.id}`, title: item.name, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revision: 1,
    repository: { owner: item.repo.split('/')[0], name: item.name, url: `https://github.com/${item.repo}`, description: item.narration[0], stars: 0, license: 'MIT', commit: item.commit, importedAt: new Date().toISOString(), readmePath: 'README.md', sections: [], warnings: [] },
    scenes: item.narration.map((narration, i) => ({ id: `scene-${i+1}`, title: `Beat ${i+1}`, sectionId: 'readme', narration, evidence: `Pinned README at ${item.commit}`, motion: 'hold' })),
    settings: { ...localVoiceDefaults, provider: 'manual', model: '', brand: '@github_trends', accent: '#f5db54', targetSeconds: 45, music: { enabled: true, selection: 'auto', volumeDb: -18, ducking: true } },
    captures: {}, exports: [], scriptOrigin: 'Original 45-second demo-first Instagram script',
  };
  const voice = await generateLocalVoice(p, msg => console.log(`${item.id}: ${msg}`), 0);
  const spokenSeconds = 44.2;
  const tempo = voice.duration / spokenSeconds;
  if (tempo < .8 || tempo > 1.25) throw new Error(`${item.id}: ${voice.duration.toFixed(2)}s needs an unnatural ${tempo.toFixed(2)} pace adjustment; revise script.`);
  const audio = path.join(folder, 'voice.wav');
  await run('ffmpeg', ['-y', '-v', 'error', '-i', path.join(artifacts, voice.audio), '-af', `atempo=${tempo},apad,atrim=duration=45`, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', audio]);
  const captions = voice.captions.map(c => ({ ...c, start: c.start / tempo, end: c.end / tempo, words: c.words?.map(w => ({ ...w, start: w.start / tempo, end: w.end / tempo })) }));
  const timings = voice.timings.map(t => ({ ...t, start: t.start / tempo, end: t.end / tempo }));
  const chosen = await selectMusicForVideo(p);
  await writeFile(path.join(folder, 'voice.json'), JSON.stringify({ ...voice, originalSeconds: voice.duration, tempo, spokenSeconds, duration: 45, captions, timings, audio }, null, 2));
  await writeFile(path.join(folder, 'captions.srt'), subtitles(captions, 'srt'));
  await writeFile(path.join(folder, 'project.json'), JSON.stringify({ ...chosen, voice }, null, 2));
  await writeFile(path.join(folder, 'caption.txt'), item.caption);
  console.log(`${item.id}: voice ready, ${voice.duration.toFixed(2)}s source → 44.2s speech + 0.8s closing hold; music ${chosen.music?.libraryId} (${chosen.music?.decision?.method}).`);
}
