"""Assemble cached local speech and measure captions; no service or model downloads."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import numpy as np
import soundfile as sf


def main():
    manifest = json.loads(Path(sys.argv[1]).read_text())
    spec = importlib.util.spec_from_file_location("ctc", Path(__file__).with_name("align-voice-ctc.py"))
    ctc = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ctc)
    model = bundle = None
    chunks, words, boundaries = [], [], []
    samples, rate = 0, 24000
    for index, scene in enumerate(manifest["scenes"]):
        audio_path = Path(scene["audio"])
        audio, sr = sf.read(audio_path, dtype="float32")
        if sr != rate or audio.ndim != 1 or not len(audio) or not np.isfinite(audio).all():
            raise RuntimeError("VoiceStudio returned invalid audio; expected finite 24 kHz mono samples.")
        key = hashlib.sha256(audio_path.read_bytes() + scene["text"].encode() + b"ctc-v2").hexdigest()
        cache = audio_path.with_suffix(".alignment.json")
        try:
            result = json.loads(cache.read_text())
        except (OSError, ValueError):
            result = {}
        if result.get("key") != key:
            if model is None:
                model, bundle = ctc.load_aligner(manifest["modelCache"])
            result = {**ctc.align(str(audio_path), scene["text"], model, bundle), "key": key}
            temporary = cache.with_suffix(".tmp")
            temporary.write_text(json.dumps(result))
            temporary.replace(cache)
        offset = samples / rate
        boundaries.append({"sceneId": scene["id"], "start": offset, "end": offset + len(audio) / rate})
        words.extend({**word, "start": word["start"] + offset, "end": word["end"] + offset} for word in result["words"])
        chunks.append(audio)
        samples += len(audio)
        if index + 1 < len(manifest["scenes"]):
            pause = np.zeros(round(manifest["pause"] * rate), dtype=np.float32)
            chunks.append(pause)
            samples += len(pause)
    sf.write(manifest["outputAudio"], np.concatenate(chunks), rate, subtype="PCM_16")
    Path(manifest["outputAlignment"]).write_text(json.dumps({"engine": "wav2vec2-base-960h/ctc-v2", "duration": samples / rate, "words": words, "scenes": boundaries}))
    print(json.dumps({"duration": samples / rate, "words": len(words)}))


if __name__ == "__main__":
    main()
