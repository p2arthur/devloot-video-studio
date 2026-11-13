# VoiceStudio local narration

## Production default

VoiceStudio with **Kokoro Puck** is now the default for new projects and existing
projects that had no explicit speech-provider choice. **Voice & music** lets you
choose Puck, Michael, or Fenrir, or explicitly switch to paid ElevenLabs.
Scripts, source snapshots, and old exports are preserved when defaults migrate.

The Node worker starts the installed backend only when a scene needs new speech.
Completed scenes and aligned narration are cached. Changing only visuals/music
reuses narration; changing a scene reuses unaffected scene audio. Cache hits do
not start VoiceStudio. The worker stops **its own** backend after two idle minutes
or on normal app shutdown. A manually started backend is reused and left running.
Health checks and browsing projects never start it. Concurrent startup requests
share a single launch. There is no automatic fallback to a paid provider.

Local narration uses individually generated scenes as configured by
the project, 0.35-second scene gaps, and CTC word alignment. A modest pitch-preserving
pace adjustment can bring a short read to the 55-second minimum; reads requiring
more than 20% slowing stop for additional source-backed content. Unsupported or
low-confidence alignment fails before export rather than inventing timings.
Numbers and common symbols are normalized for acoustic matching while captions
retain the original wording. The current local voice/alignment path is English.

The installed runtime is `data/voicestudio`; override `VOICESTUDIO_DIR` if moved.
`VOICESTUDIO_PORT` defaults to 3900 and `VOICESTUDIO_IDLE_MS` to 120000. The managed
backend uses loopback only, pins Kokoro, disables telemetry, and runs the model
cache offline. It never downloads dependencies or models during video generation.
Connections reports missing runtime/model files instead. Keep source, environment,
and both Kokoro/CTC model caches together; dependency versions are saved in
`data/voicestudio/requirements.lock.txt`. Logs are in `data/voicestudio/backend.log`.

The reproducible integration check is:

```sh
# With the standalone VoiceStudio process stopped:
npx tsx scripts/verify-local-voice.ts data/review/automatic-length-reviewed-final.json
```

It verifies cold startup, real local speech, positive word timings, shutdown, and
cache reuse while the backend remains stopped. It does not publish content.

## Original comparison history

## Installed and verified

- VoiceStudio backend **v0.5.7**, commit `beeaae08204f0de5f49d4a087ef2b0ea8fecfcb9`.
- Source, Python 3.11 environment, application data, models, and audio under
  `data/voicestudio/`. Python dependencies are recorded in its `requirements.lock.txt`.
- Loopback API: `http://127.0.0.1:3900`. No Electron desktop installation is needed
  for this API trial. Analytics disabled; no cloud speech service configured.
- Engine: `kittentts`; checkpoint `KittenML/kitten-tts-mini-0.8` (about 80 MB,
  [Apache-2.0 model card](https://huggingface.co/KittenML/kitten-tts-mini-0.8)).
  Uses ONNX CPU inference. `/health` reports the host's MPS capability, which is
  **not** evidence that KittenTTS uses the GPU.
- Preset: `expr-voice-2-m`, discovered from `/v1/audio/voices` and generated successfully.
  No cloning. English only; this engine ignores style/emotion instructions.
- Caption alignment: local Whisper `base.en` (139 MiB) with stable-ts 2.19.1.
- Upstream `voicestudio` skill installed at `~/.codex/skills/voicestudio/SKILL.md`.

## What the skill improves

Use the skill for backend health, API schema discovery, actual installed-engine
and voice checks, error handling, and preserving local/remote choices. It also
describes VoiceStudio's MCP endpoint, though no Codex MCP connection was added:
the video pipeline can use REST directly.

It does not improve repository research, hooks, or script length by itself. Keep
the DevLoot research/story/spoken-copy skills responsible for those tasks. Voice
quality still depends on the selected model and voice, pronunciation, pacing,
and listening to the output. OpenAI-compatible names such as `tts-1-hd` or `alloy`
are aliases, not quality upgrades or ElevenLabs voices.

## Restart and inspect

Check for an existing listener before starting another process:

```sh
curl --fail http://127.0.0.1:3900/health
sh scripts/start-voicestudio.sh
```

The launcher starts only the installed backend; it does not install packages or
download models. Inspect `/openapi.json` and `/v1/audio/voices` on the running
version before changing requests. Treat catalog availability and installed model
weights separately. Preserve the runtime folder when upgrading.

## Reproduce the OpenClaw comparison

The exact 150-word comparison script is in `data/voicestudio/narration.txt`.
The matching API request is `data/voicestudio/speech-request.json`. Generate only
when intentionally requesting another take; existing audio is reusable:

```sh
curl --fail-with-body --show-error http://127.0.0.1:3900/v1/audio/speech \
  -H 'Content-Type: application/json' \
  --data-binary @data/voicestudio/speech-request.json \
  --output data/voicestudio/openclaw-local.wav
data/voicestudio/venv/bin/python scripts/align-voice.py \
  data/voicestudio/openclaw-local.wav data/voicestudio/narration.txt \
  data/voicestudio/alignment.json data/voicestudio/models/whisper
npx tsx scripts/render-voice-trial.ts data/review/automatic-length-reviewed-final.json
```

The aligner uses the original script, not a replacement ASR transcript. If a
short word receives zero duration, it requires an independently measured ASR
interval with matching neighboring words and valid boundaries. It records each
repair and retains the ASR evidence. Ambiguous or missing timings stop the export;
there is no proportional timing fallback. The TypeScript adapter checks exact
script coverage and timestamps before rendering.

The renderer creates a separate artifact project, retains the comparison music,
and writes `data/voicestudio/openclaw-voicestudio.mp4`. It does not import the live
project store, regenerate the script, ask JEV to choose music, or use ElevenLabs
credits. This separate comparison harness remains useful for auditions; the normal UI now uses the production provider.

## Before making it the default

The first KittenTTS voice was rejected after listening. A second audition now uses
VoiceStudio's `mlx-audio` engine with `mlx-community/Kokoro-82M-bf16` and
mlx-audio 0.6.4. Male presets `am_michael`, `am_fenrir`, and `am_puck` were each
generated through the same REST endpoint, using the identical opening paragraph
at speed 1.0 without music. WAV samples and exact requests are in
`data/voicestudio/voice-auditions/` (9.82, 8.99, and 8.48 seconds respectively).
The model and voices are cached locally. Request `model: "mlx-audio"` explicitly;
the backend's default engine is still KittenTTS. The user selected **Puck** (`am_puck`) as the preferred voice. Its selection is
recorded in `data/voicestudio/preferred-voice.json`; new comparison files go in
`data/voicestudio/puck/`, preserving the original KittenTTS take. This preference is now also the production default.

Render the Puck take after generating and aligning its narration:

```sh
npx tsx scripts/render-voice-trial.ts data/review/automatic-length-reviewed-final.json data/voicestudio/puck
```

Puck's full comparison uses six separately generated scenes and 0.35-second
inter-scene pauses, totaling **58.995 seconds**. Whisper base.en could not reliably
time some short words in this voice, so the Puck take uses acoustic CTC alignment
with the locally installed `WAV2VEC2_ASR_BASE_960H` checkpoint (360 MiB) instead.
All 150 original words have positive-duration intervals. The lowest mean character
confidence per word was 0.463 (an acoustic alignment score, not a calibrated
probability of correctness). `scripts/align-voice-ctc.py` uses the original words
and rejects unsupported normalization, incomplete coverage, or weak evidence.
`scripts/assemble-voice-scenes.py` aligns each scene and adds its actual sample
offset; it does not estimate timing from character counts. The installed
torchaudio 2.10.0 APIs were exercised successfully; keep that version pinned for
this trial because newer versions may remove the forced-alignment APIs.

To rebuild the assembled Puck narration from the existing scene audio:

```sh
data/voicestudio/venv/bin/python scripts/assemble-voice-scenes.py \
  data/review/automatic-length-reviewed-final.json data/voicestudio/puck
cp data/voicestudio/puck/openclaw-scenes.wav data/voicestudio/puck/openclaw-local.wav
cp data/voicestudio/puck/alignment-scenes.json data/voicestudio/puck/alignment.json
```

The prior single-request Puck take is retained as `openclaw-whole-take.wav`;
the final video is `data/voicestudio/puck/openclaw-voicestudio.mp4`. Saved request
files in `scenes/` record the exact text, engine, voice, and speed for each shot.

Verified comparison on 2026-11-08: 150 words, 62.865 seconds of narration,
62.867-second 1080×1920 H.264/AAC export, six scenes. Warm speech generation took
4.48 seconds on this Mac (excludes alignment and video rendering). Five measured
word intervals were corrected across three short-word boundaries; no untimed
words remain. First, middle, and closing video frames were inspected. The
alignment/timeline tests (16) and TypeScript check passed. Listening approval and
production provider selection remain separate from this successful trial.

Listen to the local and ElevenLabs reads of the same script, especially OpenClaw,
iMessage, TypeScript, SDK, and the final comment keyword. Review word highlighting
and scene transitions in the rendered comparison. Provider selection, separate caches, readiness reporting, and on-demand lifecycle
are now integrated. ElevenLabs remains available through explicit selection. The current small engine has no voice-design or
emotion control; use the skill's capability checks when evaluating other engines.
