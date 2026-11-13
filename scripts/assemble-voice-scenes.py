"""Align separately generated scene WAVs and assemble a narration with real offsets.

Usage: python scripts/assemble-voice-scenes.py PROJECT_JSON TRIAL_DIRECTORY
Inputs: scenes/01.wav, 01.txt, 01-request.json, etc., and speech-request.json.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
import soundfile as sf


def main():
    project_path, trial_path = sys.argv[1:]
    trial = Path(trial_path).resolve()
    project = json.loads(Path(project_path).read_text())
    request = json.loads((trial / "speech-request.json").read_text())
    script = "\n\n".join(scene["narration"].strip() for scene in project["scenes"])
    if request["input"] != script:
        raise RuntimeError("Scene narration must match the full speech request.")
    aligner = Path(__file__).with_name("align-voice-ctc.py")
    cache = Path(__file__).resolve().parent.parent / "data/voicestudio/models/whisper"
    rate = 24000
    pause = np.zeros(round(0.35 * rate), dtype=np.float32)
    chunks, words, scenes = [], [], []
    samples = 0
    for index, scene in enumerate(project["scenes"], 1):
        stem = trial / "scenes" / f"{index:02d}"
        expected = {**request, "input": scene["narration"].strip()}
        if json.loads(stem.with_name(stem.name + "-request.json").read_text()) != expected or stem.with_suffix(".txt").read_text() != expected["input"]:
            raise RuntimeError(f"Scene {index} does not match its generation request.")
        audio, sr = sf.read(stem.with_suffix(".wav"), dtype="float32")
        if sr != rate or audio.ndim != 1:
            raise RuntimeError("Scene narration must be 24 kHz mono.")
        subprocess.run([sys.executable, str(aligner), str(stem.with_suffix(".wav")), str(stem.with_suffix(".txt")), str(stem.with_suffix(".json")), str(cache)], check=True)
        measured = json.loads(stem.with_suffix(".json").read_text())
        offset = samples / rate
        for word in measured["words"]:
            words.append({**word, "start": word["start"] + offset, "end": word["end"] + offset})
        scenes.append({"sceneId": scene["id"], "offset": offset, "duration": len(audio) / rate, "alignment": str(stem.with_suffix(".json"))})
        chunks.append(audio)
        samples += len(audio)
        if index < len(project["scenes"]):
            chunks.append(pause)
            samples += len(pause)
    sf.write(trial / "openclaw-scenes.wav", np.concatenate(chunks), rate, subtype="PCM_16")
    (trial / "alignment-scenes.json").write_text(json.dumps({"engine": "wav2vec2-base-960h/ctc", "scenePauseSeconds": 0.35, "scenes": scenes, "words": words}, indent=2))
    print(json.dumps({"duration": samples / rate, "words": len(words), "scenes": len(scenes)}))


if __name__ == "__main__":
    main()
