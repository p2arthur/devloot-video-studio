import { mkdir, readFile, writeFile, rename, access } from 'node:fs/promises';
import path from 'node:path';
import { config, artifacts, root } from './config';
import { run } from './process';
import { alignmentFromWords } from './word-alignment';
import { captionsFromAlignment, sceneTimings, narration, voiceKey, hash } from './timeline';
import { localVoiceRecipe, localVoices } from '../shared/voice';
import type { Project, VoiceArtifact, WordTiming } from '../shared/types';
import { verifyKokoro, voiceStudioPython, voiceStudioService, voiceStudioUrl } from './voicestudio-service';

type LocalVoiceInput = Pick<Project, 'id' | 'scenes' | 'settings'>;

export async function generateLocalVoice(p: LocalVoiceInput, report: (message: string) => void = () => {}, minimumSeconds = localVoiceRecipe.minimumSeconds): Promise<VoiceArtifact> {
  if (p.settings.voiceModel !== 'mlx-audio' || !localVoices.some(v => v.id === p.settings.voiceId)) throw new Error('Choose a supported Kokoro voice in Voice & music.');
  if (!p.scenes.length) throw new Error('Add narration before generating a voiceover.');
  const standardKey = voiceKey(p);
  const key = minimumSeconds === localVoiceRecipe.minimumSeconds ? standardKey : hash({ standardKey, minimumSeconds });
  const dir = path.join(artifacts, p.id, 'voice', key);
  const artifactPath = path.join(dir, 'artifact.json');
  try {
    const cached: VoiceArtifact = JSON.parse(await readFile(artifactPath, 'utf8'));
    if (cached.key === key) { await access(path.join(artifacts, cached.audio)); report('Reusing saved local narration'); return cached; }
  } catch { /* no complete cached result */ }
  await mkdir(dir, { recursive: true });
  const scenes = await Promise.all(p.scenes.map(async scene => {
    const request = { model: 'mlx-audio', voice: p.settings.voiceId, input: scene.narration.trim(), response_format: 'wav', speed: localVoiceRecipe.speed, language: 'en' };
    const cacheKey = hash({ request, checkpoint: localVoiceRecipe.checkpoint, version: localVoiceRecipe.version });
    const audio = path.join(artifacts, p.id, 'voice', 'local-scenes', `${cacheKey}.wav`);
    let cached = false;
    try { cached = (await readFile(audio)).length > 44; } catch { /* generate */ }
    return { id: scene.id, text: request.input, request, audio, cached };
  }));
  const missing = scenes.filter(s => !s.cached);
  if (missing.length) {
    report('Starting local VoiceStudio with Puck');
    await voiceStudioService.use(async () => {
      await verifyKokoro();
      for (const [index, scene] of missing.entries()) {
        report(`Generating local narration · scene ${index + 1} of ${missing.length}`);
        await mkdir(path.dirname(scene.audio), { recursive: true });
        const response = await fetch(`${voiceStudioUrl()}/v1/audio/speech`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(scene.request), signal: AbortSignal.timeout(240000) });
        if (!response.ok) throw new Error(`VoiceStudio returned ${response.status}. Completed scenes are saved; check data/voicestudio/backend.log for the local engine error.`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') throw new Error('VoiceStudio returned an invalid WAV response.');
        const temporary = `${scene.audio}.tmp.wav`;
        await writeFile(temporary, bytes);
        const duration = Number(await run(config.ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', temporary]));
        if (!Number.isFinite(duration) || duration <= 0) throw new Error('VoiceStudio returned undecodable audio.');
        await rename(temporary, scene.audio);
        await writeFile(`${scene.audio}.request.json`, JSON.stringify(scene.request));
      }
    });
  }
  report('Aligning local narration and captions');
  const rawAudio = path.join(dir, 'assembled.wav'), rawAlignment = path.join(dir, 'measured.json');
  const manifest = path.join(dir, 'assembly.json');
  await writeFile(manifest, JSON.stringify({ scenes, pause: localVoiceRecipe.pause, modelCache: path.join(config.voiceStudioDir, 'models/whisper'), outputAudio: rawAudio, outputAlignment: rawAlignment }));
  await run(voiceStudioPython(), [path.join(root, 'scripts/local-narration.py'), manifest]);
  const measured: { engine: string; duration: number; words: WordTiming[] } = JSON.parse(await readFile(rawAlignment, 'utf8'));
  if (!Number.isFinite(measured.duration) || measured.duration <= 0) throw new Error('Local narration has no measurable duration.');
  // Small pace correction meets the minimum without padding the video with silence.
  const tempo = minimumSeconds ? Math.min(1, measured.duration / minimumSeconds) : 1;
  if (tempo < 0.8) throw new Error('This narration is too short for a natural 55-second read. Add more source-backed detail; generated scenes are saved.');
  const audio = path.join(dir, 'narration.wav');
  await run(config.ffmpeg, ['-y', '-v', 'error', '-i', rawAudio, '-af', `atempo=${tempo}`, '-c:a', 'pcm_s16le', audio]);
  const duration = Number(await run(config.ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', audio]));
  const words = measured.words.map(w => ({ text: w.text, start: w.start / tempo, end: w.end / tempo }));
  const alignment = alignmentFromWords(narration(p.scenes), words, duration);
  const artifact: VoiceArtifact = { key, provider: 'voicestudio', alignmentEngine: measured.engine, audio: `${p.id}/voice/${key}/narration.wav`, duration, captions: captionsFromAlignment(alignment), timings: sceneTimings(p.scenes, duration, alignment), characters: narration(p.scenes).length, estimatedUsd: 0 };
  await writeFile(path.join(dir, 'response.json'), JSON.stringify({ provider: 'voicestudio', recipe: localVoiceRecipe, tempo, alignment }));
  await writeFile(`${artifactPath}.tmp`, JSON.stringify(artifact, null, 2));
  await rename(`${artifactPath}.tmp`, artifactPath);
  return artifact;
}
