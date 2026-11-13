/** Render a separate comparison from the trial's verified speech + alignment.
 * Does not import store, mutate the original project, or invoke paid providers.
 */
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { config, artifacts } from '../server/config';
import { alignmentFromWords } from '../server/word-alignment';
import { captionsFromAlignment, sceneTimings, narration, voiceKey, hash } from '../server/timeline';
import { renderProject } from '../server/render';
import { run } from '../server/process';
import type { Project, WordTiming } from '../shared/types';

const source = process.argv[2];
if (!source) throw new Error('Usage: npx tsx scripts/render-voice-trial.ts PROJECT_JSON [TRIAL_DIRECTORY]');
const trial = process.argv[3] ? path.resolve(process.argv[3]) : path.join(config.data, 'voicestudio');
const p: Project = JSON.parse(await readFile(source, 'utf8'));
const request = JSON.parse(await readFile(path.join(trial, 'speech-request.json'), 'utf8'));
if (request.input !== narration(p.scenes) || !['kittentts', 'mlx-audio'].includes(request.model)) throw new Error('Trial speech request must match the comparison script and a verified trial engine.');
const audio = path.join(trial, 'openclaw-local.wav');
const duration = Number(await run(config.ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', audio]));
const measured: { engine?: string; words: WordTiming[] } = JSON.parse(await readFile(path.join(trial, 'alignment.json'), 'utf8'));
const alignment = alignmentFromWords(narration(p.scenes), measured.words, duration);
// An isolated deterministic project ID keeps this out of the user's saved project.
p.id = `voicestudio-trial-${hash({ request, alignment }).slice(0, 16)}`;
p.settings.voiceId = request.voice;
p.settings.voiceModel = request.model;
// Preserve the comparison's selected soundtrack; don't call JEV again.
if (p.music) p.settings.music = { enabled: true, volumeDb: -24, ducking: true, ...p.settings.music, selection: 'manual' };
p.exports = [];
p.captures = {};
const key = voiceKey(p);
const relative = `${p.id}/voice/${key}`;
const voiceDir = path.join(artifacts, relative);
await mkdir(voiceDir, { recursive: true });
await copyFile(audio, path.join(voiceDir, 'narration.wav'));
p.voice = { provider: 'voicestudio', alignmentEngine: measured.engine, key, audio: `${relative}/narration.wav`, duration,
  characters: narration(p.scenes).length, estimatedUsd: 0,
  captions: captionsFromAlignment(alignment), timings: sceneTimings(p.scenes, duration, alignment) };
await writeFile(path.join(voiceDir, 'artifact.json'), JSON.stringify(p.voice, null, 2));
await writeFile(path.join(voiceDir, 'response.json'), JSON.stringify({ provider: 'voicestudio', alignmentEngine: measured.engine, request, alignment }));
const exported = await renderProject(p, 'final', (progress, message) => console.log(`${progress}% ${message}`));
p.exports.push(exported);
await writeFile(path.join(trial, 'comparison-project.json'), JSON.stringify(p, null, 2));
await copyFile(path.join(artifacts, exported.video), path.join(trial, 'openclaw-voicestudio.mp4'));
console.log(JSON.stringify({ video: path.join(trial, 'openclaw-voicestudio.mp4'), duration, words: measured.words.length }, null, 2));
