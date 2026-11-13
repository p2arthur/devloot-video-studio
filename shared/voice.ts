import type { Project } from './types';

export const localVoiceDefaults = { speechProvider: 'voicestudio' as const, voiceId: 'am_puck', voiceModel: 'mlx-audio' };
export const localVoiceRecipe = { version: 1, checkpoint: 'mlx-community/Kokoro-82M-bf16', speed: 1, pause: 0.35, alignment: 'wav2vec2-base-960h/ctc-v2', minimumSeconds: 55.3 };
export const localVoices = [{ id: 'am_puck', name: 'Puck' }, { id: 'am_michael', name: 'Michael' }, { id: 'am_fenrir', name: 'Fenrir' }];
/** Shared by the browser and worker; retain old ElevenLabs cache identities. */
export function voiceFingerprint(p: Pick<Project, 'scenes' | 'settings'>) {
  const text = p.scenes.map(s => s.narration.trim()).join('\n\n');
  if (p.settings.speechProvider === 'voicestudio') return { provider: 'voicestudio', ...localVoiceRecipe, text, sceneIds: p.scenes.map(s => s.id), voice: p.settings.voiceId, model: p.settings.voiceModel };
  return { text, voice: p.settings.voiceId, model: p.settings.voiceModel, stability: 0.5, similarity: 0.75 };
}
