# Sherlock — a standalone DevLoot reel

A 40-second vertical repository discovery film, authored directly in Codex. This folder has its own composition, narration script, acoustic timeline, original score, and renderer. It does not call the application's jobs, database, script generator, templates, or render pipeline.

The public checkout includes the composition, script, source evidence, fonts and measured timeline. Audio, rendered videos, review captures and delivery archives are generated locally and excluded from Git. Follow **Reproduce** to generate the audio and exports before rendering a fresh checkout. The deliverables below describe the generated workspace.

## Deliverables

- `out/sherlock.mp4`: final 1080 × 1920 H.264/AAC, 30 fps, limited-range Rec.709 YUV 4:2:0.
- `out/sherlock-preview.mp4`: 540 × 960 rough cut for pacing review (before final polish).
- `out/poster.png`: closing poster.
- `out/sherlock.srt`: measured caption transcript.
- `reviews/contact-sheet.jpg`: all six scenes.
- `src/Film.tsx`: editable, independently seekable React/Remotion animation.
- `src/timeline.json`: measured word and scene times, not estimated word lengths.

## Direction

Audience: developers and curious open-source users. Remember: Sherlock can find username matches, and each result still needs review.

Reference: https://www.instagram.com/reel/De60ZzgEgru/ by princegupta.ai, inspected in the browser. The source reel was 48.2 seconds. Observed traits: near-black grid, compact interface illustrations, short captions with blue selection handles, progress panel, a light-background report scene, and a closing social invitation. These visual principles inform the composition; no footage, voice, music, account identity, or brand assets from the reference are reused.

Palette: ink `#0b0d12`, panel `#14171e`, blue `#83a8ff`, mint `#8ed7ae`, paper `#f1f2ef`. IBM Plex Sans 400/600, IBM Plex Mono 400, and system Georgia italic. All important content stays inside horizontal 90–110 px margins; the bottom 230 px remains clear for platform overlays.

Small text and controls settle quickly. Large panels slide about 40 px and settle over roughly half a second. Map lines draw out from a persistent username. Captions follow acoustic word boundaries. The verification scene cuts to paper to make the distinction memorable. The final title holds after the narration.

## Source evidence

- Repository: https://github.com/sherlock-project/sherlock
- Pinned commit: `c588d7c8b476df9f9c84912a05d1430fb8cdcdae`
- README: https://github.com/sherlock-project/sherlock/blob/c588d7c8b476df9f9c84912a05d1430fb8cdcdae/docs/README.md
- License: https://github.com/sherlock-project/sherlock/blob/c588d7c8b476df9f9c84912a05d1430fb8cdcdae/LICENSE
- Documentation: https://sherlockproject.xyz/usage
- User's Radar profile: http://127.0.0.1:4321/repo/sherlock-project/sherlock

Snapshots checked November 10, 2026. Local copies are in `source/`. The README supports searching hundreds of social networks, multiple usernames, restricting sites, and CSV/XLSX export. Python and MIT licensing are supported by repository/profile metadata and the license. No star count, performance claim, or live scan result is narrated. Rediscovering an old account is an explicitly hypothetical use case. Identity verification is an editorial interpretation of what a username match establishes.

All account cards and terminal results are clearly marked illustrations using an example handle. This is a conceptual explainer, not a recording of a Sherlock execution. No person was searched.

## Timeline

| Seconds | Beat | Entry → exit | Focal point / sound |
| --- | --- | --- | --- |
| 0.00–7.37 | Hook | One handle → network map | Username, drawn connections, opening pulse |
| 7.37–12.89 | Search | Typed command → matching links | Terminal, staggered result clicks |
| 12.89–18.47 | Discover | Handle → possible forgotten profiles | Three profile illustrations, gentle ticks |
| 18.47–24.88 | Export | Handles and sites → spreadsheet | Rows, CSV and XLSX files |
| 24.88–31.18 | Verify | Dark search → light comparison | Matching handles, distinct profiles, restrained impact |
| 31.18–40.06 | Close | Project identity → save/follow invitation | Sherlock title, musical resolution, final hold |

## Audio

The already-installed local VoiceStudio engine generated the original script using the user's saved Kokoro Puck preference (`mlx-audio`, `am_puck`, speed 1.04). It uses no voice clone or paid speech service. `prepare.py` requests speech directly over loopback and aligns it with the installed WAV2VEC2 checkpoint. The self-contained `align_ctc.py` is copied from the workspace's acoustic alignment utility; it is not an application workflow. Engine dependencies and model caches remain in the existing `data/voicestudio` runtime.

`sound.py` synthesizes an original deterministic D-minor electronic bed, clicks, and impacts with NumPy. No stock music or reference-reel audio is used. `public/master.wav` mixes normalized narration over that score.

## Reproduce

From the repository root, with its installed dependencies:

```sh
# Existing local VoiceStudio must be running at 127.0.0.1:3900 for uncached speech.
data/voicestudio/venv/bin/python standalone/sherlock/prepare.py
data/voicestudio/venv/bin/python standalone/sherlock/sound.py
ffmpeg -hide_banner -loglevel error -y -i standalone/sherlock/public/voice.wav -i standalone/sherlock/public/score.wav -filter_complex '[0:a]loudnorm=I=-17:TP=-2:LRA=8,aresample=48000[v];[v][1:a]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.89:level=0[a]' -map '[a]' -c:a pcm_s24le standalone/sherlock/public/master.wav
./node_modules/.bin/tsc -p standalone/sherlock/tsconfig.json
node standalone/sherlock/render.mjs stills
node standalone/sherlock/render.mjs final
```

Visual-only edits reuse the rendered audio. For narration changes, remove only that scene's cached `public/<scene-id>.wav` before running `prepare.py`; retain old exports as desired. The renderer uses the existing Playwright Chromium executable and Remotion packages directly, then converts its full-range BT.601 output to limited-range Rec.709 with FFmpeg. Publishing is outside this project; nothing is posted.
