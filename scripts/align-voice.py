"""Align a known narration against local audio; never substitute an ASR transcript.

Requires the isolated VoiceStudio trial environment (stable-ts + Whisper base.en).
Usage: python scripts/align-voice.py AUDIO TEXT OUTPUT MODEL_CACHE
"""
import json
from pathlib import Path
import sys
import re
import torch
import stable_whisper


def main():
    audio, text_path, output, cache = sys.argv[1:]
    # Installation/download is separate from generation: no surprise model fetches.
    checkpoint = Path(cache) / "base.en.pt"
    if not checkpoint.is_file():
        raise RuntimeError("Whisper base.en is not installed in the trial model cache.")
    torch.set_num_threads(4)
    model = stable_whisper.load_model(str(checkpoint), device="cpu")
    result = model.align(audio, Path(text_path).read_text(), language="en", verbose=None,
                         original_split=True, regroup=False)
    if result is None:
        raise RuntimeError("Whisper could not align this narration.")
    words = [{"text": word.word.strip(), "start": word.start, "end": word.end}
             for segment in result.segments for word in segment.words]
    # Whisper alignment sometimes assigns zero duration to short sentence onsets.
    # Recover only independently measured ASR intervals with matching context;
    # never give missing words a guessed duration or replace script wording.
    repairs = []
    if any(word["end"] <= word["start"] for word in words):
        transcript = model.transcribe(audio, language="en", fp16=False, verbose=None, regroup=False)
        transcript.save_as_json(str(Path(output).with_suffix(".asr.json")))
        observed = [word for segment in transcript.segments for word in segment.words]
        normalize = lambda value: re.sub(r"\W+", "", value).casefold()
        for i, word in enumerate(words):
            if word["end"] > word["start"]:
                continue
            candidates = []
            for j, candidate in enumerate(observed):
                if normalize(candidate.word) != normalize(word["text"]) or abs(candidate.start - word["start"]) > 0.5:
                    continue
                before = i == 0 or (j > 0 and normalize(observed[j-1].word) == normalize(words[i-1]["text"]))
                after = i == len(words)-1 or (j+1 < len(observed) and normalize(observed[j+1].word) == normalize(words[i+1]["text"]))
                lower = words[i-1]["end"] if i else 0
                upper = words[i+1]["start"] if i+1 < len(words) else float("inf")
                if before and after and lower <= candidate.start < candidate.end <= upper:
                    candidates.append((i, [candidate]))
                    continue
                # Recheck the neighboring words too: a stretched previous word
                # can swallow the onset. Replace the whole matching three-word
                # window with ASR measurements, bounded by untouched neighbors.
                left, right = max(0, i-1), min(len(words)-1, i+1)
                window = observed[j-(i-left):j+(right-i)+1]
                lower = words[left-1]["end"] if left else 0
                upper = words[right+1]["start"] if right+1 < len(words) else float("inf")
                ordered = len(window) == right-left+1 and all(w.end > w.start for w in window) and all(a.end <= b.start for a, b in zip(window, window[1:]))
                if before and after and ordered and lower <= window[0].start and window[-1].end <= upper:
                    candidates.append((left, window))
            if len(candidates) != 1:
                raise RuntimeError(f"No unambiguous measured timing for {word['text']!r}; keep this audio for review.")
            left, window = candidates[0]
            for offset, candidate in enumerate(window):
                target = words[left+offset]
                repairs.append({"index": left+offset, "text": target["text"], "original": [target["start"], target["end"]], "measured": [candidate.start, candidate.end]})
                target.update(start=candidate.start, end=candidate.end)
    Path(output).write_text(json.dumps({"engine": "stable-ts/whisper-base.en", "measuredRepairs": repairs, "words": words}, indent=2))
    print(json.dumps({"alignedWords": len(words), "measuredRepairs": len(repairs), "output": output}))


if __name__ == "__main__":
    main()
