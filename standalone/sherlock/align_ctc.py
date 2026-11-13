"""English CTC alignment for local narration; preserves original caption words.

Uses installed torchaudio 2.10's forced_align/merge_tokens APIs, documented at
https://docs.pytorch.org/audio/2.8/tutorials/ctc_forced_alignment_api_tutorial.html
The fixed acoustic checkpoint must already exist; no implicit model download.
Same CLI contract as align-voice.py; the fourth argument identifies the Whisper
cache, whose sibling torch cache contains the CTC checkpoint.
"""
import json
from pathlib import Path
import re
import unicodedata
from num2words import num2words
import sys
import torch
import torchaudio
import soundfile as sf


def load_aligner(cache):
    torch_home = Path(cache).parent / "torch"
    checkpoint = torch_home / "hub/checkpoints/wav2vec2_fairseq_base_ls960_asr_ls960.pth"
    if not checkpoint.is_file():
        raise RuntimeError("Install the WAV2VEC2_ASR_BASE_960H alignment checkpoint first.")
    torch.hub.set_dir(str(torch_home / "hub"))
    torch.set_num_threads(4)
    bundle = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
    model = bundle.get_model().eval()
    return model, bundle


def spoken_token(word):
    value = unicodedata.normalize("NFKD", word.replace("’", "'")).encode("ascii", "ignore").decode()
    currency = " dollars" if "$" in value else ""
    value = value.replace("$", "").replace("%", " percent").replace("&", " and ").replace("+", " plus ")
    value = re.sub(r"\d+(?:,\d{3})*(?:\.\d+)?", lambda m: num2words(m.group().replace(",", "")), value)
    value = re.sub(r"[^A-Z' ]", "", (value + currency).upper())
    return "|".join(value.split())


def align(audio_path, text, model, bundle):
    original = text.split()
    normalized = [spoken_token(word) for word in original]
    if any(not word for word in normalized):
        raise RuntimeError("Local caption alignment needs English narration with pronounceable words.")
    transcript = "|".join(normalized)
    labels = {letter: index for index, letter in enumerate(bundle.get_labels())}
    targets = torch.tensor([[labels[letter] for letter in transcript]], dtype=torch.int32)
    waveform, sample_rate = sf.read(audio_path, dtype="float32", always_2d=True)
    waveform = torch.from_numpy(waveform.mean(axis=1)).unsqueeze(0)
    waveform = torchaudio.functional.resample(waveform, sample_rate, bundle.sample_rate)
    with torch.inference_mode():
        logits, _ = model(waveform)
        emission = logits.log_softmax(-1)
        aligned, scores = torchaudio.functional.forced_align(emission, targets, blank=0)
        spans = torchaudio.functional.merge_tokens(aligned[0], scores[0].exp(), blank=0)
    if [span.token for span in spans] != targets[0].tolist():
        raise RuntimeError("Acoustic alignment did not cover the exact transcript.")
    frame_seconds = waveform.shape[1] / bundle.sample_rate / emission.shape[1]
    words, cursor = [], 0
    for text, normalized_word in zip(original, normalized):
        group = spans[cursor:cursor + len(normalized_word)]
        confidence = sum(float(span.score) for span in group) / len(group)
        if confidence < 0.05:
            raise RuntimeError(f"Acoustic evidence too weak for {text!r}; inspect this scene.")
        words.append({"text": text, "start": group[0].start * frame_seconds, "end": group[-1].end * frame_seconds, "confidence": confidence})
        cursor += len(normalized_word) + 1  # separator between words
    return {"engine": "wav2vec2-base-960h/ctc-v2", "words": words}


def main():
    audio_path, text_path, output_path, cache = sys.argv[1:]
    model, bundle = load_aligner(cache)
    result = align(audio_path, Path(text_path).read_text(), model, bundle)
    Path(output_path).write_text(json.dumps(result, indent=2))
    print(json.dumps({"words": len(result["words"]), "minimumConfidence": min(w["confidence"] for w in result["words"])}))


if __name__ == "__main__":
    main()
