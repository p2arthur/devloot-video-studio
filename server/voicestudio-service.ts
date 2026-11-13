import { existsSync, readdirSync, openSync, closeSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { config } from './config';
import { LocalService } from './local-service';

export const voiceStudioUrl = () => `http://127.0.0.1:${config.voiceStudioPort}`;
export const voiceStudioPython = () => path.join(config.voiceStudioDir, 'venv/bin/python');
export function voiceStudioInstalled() {
  const dir = config.voiceStudioDir;
  const snapshots = path.join(dir, 'models/hub/models--mlx-community--Kokoro-82M-bf16/snapshots');
  try {
    return existsSync(voiceStudioPython()) && existsSync(path.join(dir, 'source/backend/main.py')) &&
      existsSync(path.join(dir, 'models/torch/hub/checkpoints/wav2vec2_fairseq_base_ls960_asr_ls960.pth')) &&
      readdirSync(snapshots).some(revision => ['kokoro-v1_0.safetensors', 'config.json', 'voices/am_puck.safetensors'].every(file => existsSync(path.join(snapshots, revision, file))));
  } catch { return false; }
}
async function healthy() {
  try { const r = await fetch(`${voiceStudioUrl()}/health`, { signal: AbortSignal.timeout(1500) }); return r.ok && (await r.json()).status === 'ok'; } catch { return false; }
}
async function portInUse() {
  return new Promise<boolean>(resolve => {
    const socket = net.connect(config.voiceStudioPort, '127.0.0.1');
    const done = (used: boolean) => { socket.destroy(); resolve(used); };
    socket.setTimeout(1000); socket.once('connect', () => done(true)); socket.once('error', () => done(false)); socket.once('timeout', () => done(false));
  });
}
export const voiceStudioService = new LocalService({
  ready: healthy,
  attempts: 120,
  idleMs: config.voiceStudioIdleMs,
  wait: () => delay(500),
  start: async () => {
    if (!voiceStudioInstalled()) throw new Error('VoiceStudio or its local voice/alignment models are missing. Check Connections and the VoiceStudio setup guide.');
    if (await portInUse()) throw new Error(`Port ${config.voiceStudioPort} is occupied by a backend that is not ready. Check VoiceStudio before retrying.`);
    const dir = config.voiceStudioDir;
    await mkdir(path.join(dir, 'runtime'), { recursive: true });
    const log = openSync(path.join(dir, 'backend.log'), 'a');
    const child = spawn(voiceStudioPython(), ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', String(config.voiceStudioPort)], {
      cwd: path.join(dir, 'source'), stdio: ['ignore', log, log],
      env: { ...process.env, PYTHONPATH: `${path.join(dir, 'source/backend')}:${path.join(dir, 'source')}`, OMNIVOICE_DATA_DIR: path.join(dir, 'runtime'), HF_HOME: path.join(dir, 'models'), HF_HUB_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1', OMNIVOICE_ANALYTICS_DISABLED: '1', OMNIVOICE_TTS_BACKEND: 'mlx-audio', OMNIVOICE_MLX_AUDIO_MODEL: 'kokoro', OMNIVOICE_PRELOAD_TTS_ASR: '0', OMNIVOICE_PRELOAD_CAPTURE_ASR: '0', OMNIVOICE_PRELOAD_WATERMARK: '0' },
    });
    closeSync(log);
    let ended = false;
    child.once('error', () => { ended = true; }); child.once('exit', () => { ended = true; });
    return { exited: () => ended, stop: async () => {
      if (ended) return;
      child.kill('SIGTERM');
      for (let i = 0; i < 30 && !ended; i++) await delay(100);
      if (!ended) child.kill('SIGKILL');
    } };
  },
});
export async function voiceStudioStatus() {
  const installed = voiceStudioInstalled(), running = await healthy();
  return { installed, running, managed: voiceStudioService.managed, message: !installed ? 'Install the local VoiceStudio runtime and models.' : running ? 'Local narration is ready.' : 'Starts automatically when narration is needed.' };
}
export async function verifyKokoro() {
  const r = await fetch(`${voiceStudioUrl()}/v1/audio/voices`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`VoiceStudio voice discovery returned ${r.status}.`);
  const data = await r.json();
  const engine = data.engines?.find((e: { id: string }) => e.id === 'mlx-audio');
  if (!engine?.available || !['kokoro', 'mlx-community/Kokoro-82M-bf16'].includes(engine.active_model_id)) throw new Error('VoiceStudio must have its MLX-Audio engine set to the installed Kokoro model.');
}
