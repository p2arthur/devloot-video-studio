import type { Capabilities, Settings } from '../shared/types';
import { localVoiceDefaults, localVoices } from '../shared/voice';

export function SpeechSettings({ settings, health, disabled, change }: { settings: Settings; health: Capabilities | null; disabled: boolean; change: (settings: Settings) => void }) {
  const local = settings.speechProvider === 'voicestudio';
  return <>
    <label>NARRATION PROVIDER<select aria-label="Narration provider" disabled={disabled} value={settings.speechProvider || 'elevenlabs'} onChange={event => change({ ...settings, ...(event.target.value === 'voicestudio' ? localVoiceDefaults : { speechProvider: 'elevenlabs' as const, voiceId: health?.voiceId || 'TX3LPaxmHKxFdv7VOQHJ', voiceModel: health?.voiceModel || 'eleven_flash_v2_5' }) })}>
      <option value="voicestudio">VoiceStudio · local · default</option><option value="elevenlabs">ElevenLabs · paid</option>
    </select></label>
    {local ? <label>VOICE<select aria-label="Narrator voice" disabled={disabled} value={settings.voiceId} onChange={event => change({ ...settings, voiceId: event.target.value })}>{localVoices.map(voice => <option key={voice.id} value={voice.id}>{voice.name}{voice.id === 'am_puck' ? ' · default' : ''}</option>)}</select><small>Kokoro · starts automatically · no speech API credits</small></label> : <>
      <label>ELEVENLABS VOICE ID<input disabled={disabled} value={settings.voiceId} onChange={event => change({ ...settings, voiceId: event.target.value })}/></label>
      <label>SPEECH MODEL<input disabled={disabled} value={settings.voiceModel} onChange={event => change({ ...settings, voiceModel: event.target.value })}/></label>
    </>}
  </>;
}
