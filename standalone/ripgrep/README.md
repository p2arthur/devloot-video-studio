# ripgrep — DevLoot repository reel

A vertical narrated film about finding a setting in an unfamiliar codebase, inspired by the existing Sherlock reel.

The public checkout includes the composition, script, source evidence, fonts and measured timeline. Audio, rendered videos, review captures and delivery archives are generated locally and excluded from Git. Copy `settings.example.json` to `settings.json`, set your VoiceStudio runtime path, and run `prepare.py` with that runtime's Python before rendering a fresh checkout. The deliverables below describe the generated workspace.

## Deliverables

- `out/reel.mp4`: final 1080 × 1920, 30 fps, H.264/AAC, limited-range Rec.709.
- `out/reel.srt`: subtitles from acoustic word alignment.
- `out/poster.png`: closing poster.
- `project.json`: editable script, visual copy, palette and source references.
- `src/Film.tsx`: editable Remotion composition.
- `public/`: bundled fonts, cached narration and audio mix.
- `source/`: pinned documentation, reference frames and direction.
- `reviews/`: contact sheets and verification records.

## Edit and render

In this workspace, installed Node dependencies are resolved from the repository root. For a separate checkout, run `npm install` inside this folder first; FFmpeg, ffprobe, Python 3 and Playwright Chromium must also be available. Package versions are pinned in `package.json`.

Edit visual copy or colors in `project.json`, or animation in `src/Film.tsx`. Reuse the included audio when narration is unchanged:

```sh
npm run check
node render.mjs stills
node render.mjs preview
node render.mjs final
```

The source has cached audio, so visual changes need no speech service. Narration changes require the already-installed local VoiceStudio runtime and model checkpoint. Update `settings.json` to that runtime and start its backend on port 3900. In the original workspace:

```sh
data/voicestudio/venv/bin/python standalone/ripgrep/prepare.py
data/voicestudio/venv/bin/python standalone/ripgrep/verify.py --mode final
```

For a moved project, invoke the same scripts using your installed Python environment, which needs NumPy, soundfile, Pillow, torch, torchaudio with forced alignment, and num2words. Voice/model dependencies are external; they are not bundled. `prepare.py` measures speech and updates the timeline, captions and mix. Do not manually change word timestamps.

## Evidence and review

The README, guide and MIT license were retrieved at a pinned Git commit. See `source/commit.json` and the URLs in `project.json`. Search results are labeled hypothetical examples. No ripgrep performance test or real project search is claimed.

Final verification results and the limits of audio review are recorded in `reviews/review.md`. Nothing is published.
