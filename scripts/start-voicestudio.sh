#!/bin/sh
# Start the isolated, already-installed trial backend; never fetch models here.
set -eu
studio_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
trial_root="$studio_root/data/voicestudio"
test -x "$trial_root/venv/bin/python" || { echo 'VoiceStudio trial environment is missing.' >&2; exit 1; }
test -f "$trial_root/source/backend/main.py" || { echo 'VoiceStudio source checkout is missing.' >&2; exit 1; }
export OMNIVOICE_DATA_DIR="$trial_root/runtime"
export HF_HOME="$trial_root/models"
export OMNIVOICE_ANALYTICS_DISABLED=1
export OMNIVOICE_TTS_BACKEND=mlx-audio
export OMNIVOICE_MLX_AUDIO_MODEL=kokoro
export HF_HUB_OFFLINE=1
export HF_HUB_DISABLE_TELEMETRY=1
export OMNIVOICE_PRELOAD_TTS_ASR=0
export OMNIVOICE_PRELOAD_CAPTURE_ASR=0
export OMNIVOICE_PRELOAD_WATERMARK=0
export PYTHONPATH="$trial_root/source/backend:$trial_root/source"
exec "$trial_root/venv/bin/python" -m uvicorn main:app --host 127.0.0.1 --port 3900
