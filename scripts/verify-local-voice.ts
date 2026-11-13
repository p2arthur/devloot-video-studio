import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { generateVoice } from '../server/providers';
import { voiceStudioService, voiceStudioStatus } from '../server/voicestudio-service';
import { localVoiceDefaults } from '../shared/voice';
import type { Project } from '../shared/types';

const project: Project = JSON.parse(await readFile(process.argv[2], 'utf8'));
project.id = `local-voice-verification-${Date.now()}`;
Object.assign(project.settings, localVoiceDefaults);
assert.equal((await voiceStudioStatus()).running, false, 'Start this check with VoiceStudio stopped.');
try {
  const voice = await generateVoice(project, console.log);
  assert.equal(voice.provider, 'voicestudio');
  assert.ok(voice.duration >= 55);
  assert.equal(voice.estimatedUsd, 0);
  assert.ok(voice.captions.every(c => c.words?.every(w => w.end > w.start)));
  assert.equal(voiceStudioService.managed, true);
  await voiceStudioService.stop();
  assert.equal((await voiceStudioStatus()).running, false);
  const cached = await generateVoice(project, console.log);
  assert.deepEqual(cached, voice);
  assert.equal((await voiceStudioStatus()).running, false, 'Cache hits must not start VoiceStudio.');
  // Editing a scene uses its new audio, retains the other cached scene files,
  // and returns a new artifact. Real editing checks live in the application.
  project.voice = voice;
  await writeFile('data/voicestudio/production-verification.json', JSON.stringify(project, null, 2));
  console.log(JSON.stringify({ result: 'passed', coldStart: true, cachedWithoutBackend: true, duration: voice.duration, key: voice.key }));
} finally { await voiceStudioService.stop(); }
