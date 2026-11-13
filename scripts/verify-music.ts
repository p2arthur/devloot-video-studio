import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Project } from '../shared/types';
const temporary = await mkdtemp(path.join(tmpdir(), 'devloot-music-check-'));
process.env.DATA_DIR = temporary;
const { ensureDefaultMusic, importMusic, musicMixFilter } = await import('../server/music');
const { config, artifacts } = await import('../server/config');
const { run } = await import('../server/process');
try {
  const project = { id: 'default-fixture', settings: {} } as Project;
  await ensureDefaultMusic(project);
  assert.ok(project.music?.name.includes('audioera-sport-rock'));
  assert.equal(project.settings.music?.enabled, true);
  const selected = { ...project.music!, name: 'Custom track' };
  project.music = selected;
  await ensureDefaultMusic(project);
  assert.equal(project.music, selected, 'keep an explicitly selected track');
  delete project.music; project.settings.music!.enabled = false;
  await ensureDefaultMusic(project);
  assert.equal(project.music, undefined, 'respect an explicit mute choice');
  const track = path.join(temporary, 'music.wav'), voice = path.join(temporary, 'voice.wav');
  await run(config.ffmpeg, ['-v','error','-y','-f','lavfi','-i','sine=frequency=1000:duration=1',track]);
  await run(config.ffmpeg, ['-v','error','-y','-f','lavfi','-i',"aevalsrc='if(between(t,1,3),0.3*sin(2*PI*220*t),0)':s=48000:d=4",voice]);
  const data = await readFile(track);
  const asset = await importMusic('fixture', 'music.wav', data);
  assert.equal((await importMusic('fixture', 'same.wav', data)).audio, asset.audio);
  await assert.rejects(importMusic('fixture', 'invalid.mp3', Buffer.from('This is not audio.')), /could not be decoded/);
  const measured: number[][] = [];
  for (const ducking of [false, true]) {
    const output = path.join(temporary, `mixed-${ducking}.wav`), pcm = path.join(temporary, `band-${ducking}.pcm`);
    await run(config.ffmpeg, ['-v','error','-y','-i',voice,'-stream_loop','-1','-i',path.join(artifacts, asset.audio),'-filter_complex',musicMixFilter(4, { enabled: true, volumeDb: -18, ducking }, '0:a', '1:a'),'-map','[a]','-t','4',output]);
    await run(config.ffmpeg, ['-v','error','-y','-i',output,'-af','bandpass=f=1000:width_type=h:w=20','-ac','1','-ar','8000','-f','f32le',pcm]);
    const bytes = await readFile(pcm);
    const rms = (start: number, end: number) => {
      let sum = 0, count = 0;
      for (let i = Math.round(start * 8000); i < Math.round(end * 8000); i++) { const v = bytes.readFloatLE(i * 4); sum += v * v; count++; }
      return Math.sqrt(sum / count);
    };
    measured.push([rms(0,0.08),rms(0.85,0.95),rms(1.6,2.4),rms(3.3,3.5),rms(3.94,3.99)]);
  }
  assert.ok(measured[1][2] < measured[0][2] * 0.6, 'music should drop under speech');
  assert.ok(measured[0][0] < measured[0][1] * 0.3, 'music should fade in');
  assert.ok(measured[0][4] < measured[0][1] * 0.3, 'music should fade out');
  assert.ok(measured[0][3] > measured[0][1] * 0.25, 'a one-second track must still play after three seconds');
  console.log('PASS: audio validation, cached uploads, short-track looping, fade-in/out, and measured music ducking. No paid services used.');
} finally { await rm(temporary, { recursive: true, force: true }); }
