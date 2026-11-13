import { expect, it } from 'vitest';
import { localVoiceDefaults, voiceFingerprint } from '../../shared/voice';
import { hash, voiceKey } from '../../server/timeline';
import type { Project } from '../../shared/types';

it('keeps legacy paid cache keys while separating local voices and scene boundaries', () => {
  const p = { scenes: [{ id: 'a', narration: 'Hello.' }], settings: { voiceId: 'voice', voiceModel: 'model' } } as Project;
  const old = hash({ text: 'Hello.', voice: 'voice', model: 'model', stability: 0.5, similarity: 0.75 });
  expect(voiceKey(p)).toBe(old);
  p.settings.speechProvider = 'elevenlabs'; expect(voiceKey(p)).toBe(old);
  Object.assign(p.settings, localVoiceDefaults);
  const local = voiceKey(p); expect(local).not.toBe(old);
  expect(voiceFingerprint(p)).toMatchObject({ voice: 'am_puck', provider: 'voicestudio' });
  p.settings.voiceId = 'am_michael'; expect(voiceKey(p)).not.toBe(local);
  p.settings.voiceId = 'am_puck'; p.scenes[0].id = 'b'; expect(voiceKey(p)).not.toBe(local);
});
