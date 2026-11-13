# DevLoot Video Studio

A local web app for turning public GitHub repositories into short vertical videos: source-backed scripts, repository source views, gentle camera movement, local Puck narration through VoiceStudio, and word-synchronized captions.

**VoiceStudio + Kokoro Puck is the default narrator.** The studio starts its local backend only for uncached speech and stops a backend it started after two idle minutes. Existing projects adopt this default on upgrade; saved exports remain available. Choose ElevenLabs explicitly in **Voice & music** to use the paid provider. [Local setup and operation](docs/voicestudio-trial.md).


## Sprint 1

Open [Sprint 1 in the studio](http://127.0.0.1:4318/#sprint) and choose **TikTok** or **Instagram**. Each plan has its own projects, captions, review checks, and calendar. Both start from the same 20 researched repositories.

TikTok starts on November 9, 2026 at 9 a.m., noon, 3 p.m., and 6 p.m. Vancouver time (UTC−7). Use the bio invitation for TikTok and link the published guide from the episode. [DevLoot Repo Guides](https://devloot.xyz/blog/repo-guides/) collects the published articles. Instagram has its own briefs for the November 10 work session.

Prepare an episode to open its project, then generate or edit the script and review the finished video. Changing the selected opening updates the brief. Regenerate the script when you want to apply that opening to the narration. The current export and its review determine readiness.

Use TikTok Studio for public scheduling. The studio’s API integration uploads finished MP4s to the TikTok inbox when connected. For Instagram, use the separate publisher. The calendar files record posting slots and review checkpoints. Record scheduled TikTok URLs separately from published URLs.

Account learning logs and dated scheduling records stay in the local workspace and are excluded from the public repository.

## Run locally

Requires Node.js **22.13+**, npm, and **FFmpeg / ffprobe** on your PATH. The renderer needs the `libx264`, AAC, PNG, crop, and overlay components. It does **not** require FFmpeg's libass or drawtext support; Chromium typesets the captions using bundled fonts.

```sh
npm ci
npm run setup:browser
npm run setup:music
cp .env.example .env
npm run dev
```

Open **http://127.0.0.1:4318**. The server binds to loopback only. No Docker, database service, hosted renderer, or paid account is required to import a repo and export a silent draft.

For a built client:

```sh
npm run build
npm start
```

Keep the server running during jobs. The browser tab can be closed. API/server changes require a server restart; client changes hot-reload during development.

## Make a video

1. Import a public repository root URL, such as `https://github.com/microsoft/playwright`.
2. Optionally open **Edit scenes and settings** to adjust the script, voice, and creative direction. Choose Ollama or OpenRouter if you want an untouched starter script written automatically; manual mode uses the current scenes.
3. New projects use **Automatic · JEV chooses** background music. Under **Background music**, choose a library track, upload your own, or disable music.
4. Select **Generate full video**. One queued job captures scenes, generates or reuses narration from the selected voice provider, synchronizes captions, mixes enabled music, and exports the finished MP4. The video preview and MP4/subtitle downloads appear when it finishes.

For a manual upload, use the MP4 and **Cover image** from the same export. Their filenames share the platform and export ID. In the platform composer, apply the cover and verify both the cover preview and the first second of playback show the repository header before scheduling.

The button displays the narration estimate for the current text. Generating a new script can change that estimate; OpenRouter charges may also apply. Each completed stage is saved, so a failed render can reuse its script and cached speech when you retry. Paid speech requests with uncertain outcomes are never automatically retried.

**Advanced production controls** retains silent drafts, standalone narration generation, and final-only rendering. The scene editor also retains standalone script generation and capture controls. Review source claims before publishing.

Exports use a fixed, rounded copper-orange frame around the scrolling source, with the same framing shown in scene previews. The inset preserves the source aspect ratio and keeps captions inside the frame.

Drafts carry a `SILENT DRAFT` label. New projects target **60 seconds**; the minimum is **55 seconds** for both drafts and final videos. Generated scripts aim for 150–174 words at the default target. Short manual scripts are rejected before a paid speech request, and final exports reject narration shorter than 55 seconds instead of padding it with silence. Expand the script with a supported scenario if necessary. Final exports use the actual voice duration and returned timestamps. A final export never quietly falls back to silent audio or approximate speech captions.

### Background music

Upload an MP3, WAV, M4A, OGG, or FLAC file, up to 30 MB and 20 minutes. FFmpeg normalizes it locally; the default mix is a quiet **−18 dB** with automatic lowering during narration. Music fades in and out, and short tracks loop to cover the video. Use the checkbox to disable music without removing the track. The track preview plays music alone; render a final video to hear the full mix. Silent drafts stay silent.

Run `npm run setup:music` to install the available Pixabay tracks into the ignored `data/music-library/` folder. Tracks without a direct download URL need to be downloaded manually; the command prints their source links and expected paths. The catalog and source links live in `shared/music-library.ts`; each installed track keeps its source, hash, and license metadata alongside the audio. Retain that information when publishing. License certificates are linked in download metadata, not automatically acquired. Stock audio is not redistributed with this repository.

Automatic mode sends repository context, the narration, and these five track descriptions to JEV. JEV matches descriptions; it does not listen to audio. Only a coherent, sufficiently confident choice from the installed library is accepted. Unavailable or uncertain JEV responses use the quiet ambient fallback. The decision, model, confidence, and selected track are saved under `music-decisions/`. Unchanged selections are reused; changed narration or repository context triggers a new selection. Transient failures can be retried after five minutes. This uses the configured OpenRouter credits.

Music changes reuse the existing voiceover and word timestamps, so they require no additional ElevenLabs credits. Original audio, normalized audio, mix settings, and selection metadata are retained for reproducibility. The reset button returns to automatic selection. Explicitly selected or uploaded tracks and muted projects retain their settings. Existing projects keep their current track until you choose Automatic. Files used by previous exports remain on disk. Before importing a repository, install a library track with `npm run setup:music` or set `DEFAULT_MUSIC_PATH` to a local audio file. Existing workspaces can keep their local Sport Rock fallback at `assets/music/audioera-sport-rock-energetic-intro-628912.mp3`.

## Motion Reels

Open **Motion Reels** in the sidebar or visit [the tab](http://127.0.0.1:4318/#motion). Pick a repository from the curated shortlist and edit its script. Each beat links to the GitHub source behind it. The shortlist includes Code Animation Prompts, Motion FX Lab, Liquid Shape Distortions, MuJoCo, Teardown, and three-fluid-fx.

Choose a style before rendering. **Scroll** opens the original repository walkthrough in Workbench. **Tiled** uses animated demo frames and chapter titles. **Full Bleed** puts text over edge-to-edge footage and gives video more time than stills within a shot. **Scroll + Demo** opens with the pinned README scrolling, then cuts to edge-to-edge demo footage with captions. **Paper Cut** uses editorial headlines, overlapping demo windows, and typed example prompts where a beat includes one. Narrated Paper Cut exports add soft synthesized taps when a new beat lands.

Select **Render reel** to queue a 1080 × 1920 Motion Reels export. Each style closes with “Follow for more open source projects explained” and a DevLoot end banner. A 100–130 word script typically runs about 35–45 seconds. It uses local Puck narration when VoiceStudio is installed. A silent draft is available with estimated caption timing. Each export includes an MP4, cover, subtitles, and a manifest with the style, source links, commit, asset terms, and beat timings. Review the linked asset terms before sharing an export.

In Paper Cut, the opening headline and demo appear in the first frame. Write the first sentence so the topic is clear, show a specific result that makes the viewer curious, then explain what makes it work. The animated bird uses the hacker poses from `devloot-core/client/public/mascot-hacker`.

**Pixel Cut is the default style.** It opens on the demo, changes the crop as the shot moves, and cuts between demos with stepped wipes. The dark grid and scan texture use DevLoot’s pixel mark and static community map from `devloot-core/client/public`. For a shot that keeps its subject near the center, use `pixelCrop: true` on the catalog asset to give it a taller crop in this style.

The studio downloads and caches the shortlist’s commit-pinned media on first render. It needs GitHub access, Playwright Chromium, and FFmpeg. Render jobs share the existing queue and completed exports remain available after a restart. Script edits are saved per repository in the current browser. To add another researched pick, add its evidence links, media, and starter script in `shared/motion-catalog.ts`.

## Providers

Edit `.env`, then restart the server. API keys remain server-side and are excluded from Git and project exports.

| Variable | Purpose |
| --- | --- |
| `OLLAMA_BASE_URL` | Defaults to `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Default local writer; when set, new projects select Ollama. Installed models also appear in the UI |
| `DEFAULT_MUSIC_PATH` | Optional override for the legacy fallback when the library is absent |
| `MUSIC_LIBRARY_PATH` | Optional location for the five downloaded tracks; defaults to `data/music-library` |
| `GITHUB_TOKEN` | Authenticates public repository import, script research, and trend collection |
| `OPENROUTER_API_KEY` | Enables the hosted script provider |
| `OPENROUTER_MODEL` | Default model ID; choose one supporting structured output |
| `JEV_API_KEY` | Optional OpenRouter credential for repository assessment and music selection; independent of the writer |
| `JEV_MODEL` | Defaults to `typesafe/jev-1.13` |
| `ELEVENLABS_API_KEY` | Enables paid narration generation |
| `ELEVENLABS_VOICE_ID` | Default voice; can be changed per project |
| `ELEVENLABS_MODEL` | Defaults to `eleven_flash_v2_5`; must support speech timing |
| `ELEVENLABS_USD_PER_1K` | Cost estimate per 1,000 characters; set to your account rate |
| `DATA_DIR` | Defaults to `./data` |
| `PORT` | Defaults to `4318`; development HMR uses the next port |
| `FFMPEG_PATH`, `FFPROBE_PATH` | Override executable paths if necessary |

Ollama and OpenRouter write scripts; they do not capture video. OpenRouter routing requires supported parameters and disables provider fallback for more predictable behavior. Generated evidence excerpts are checked against the imported source; this is a provenance check, **not** proof that every claim is true. Review the narration before publishing.

## Script-writing skills and research

The runtime loads these project-owned skills into every Ollama/OpenRouter script request:

- [Repository research](.agents/skills/devloot-repo-research/SKILL.md): audience, real use cases, documented features, constraints, and dated GitHub evidence.
- [Video storytelling](.agents/skills/devloot-video-story/SKILL.md): a problem-to-useful-scenario narrative across 5–7 scenes, with the closing line **“Comment <keyword> down below to get the repo link.”** The writer chooses a source-backed topic keyword, such as **notion** or **blog** for Nobelium; starter scripts use the repository name.
- [Spoken copy](.agents/skills/devloot-spoken-copy/SKILL.md): conversational rhythm, breath-length phrasing, and concrete details, adapted from the local anti-slop/narrative skills and [ai-voiceover](https://github.com/social-media-skills/skills/tree/main/skills/ai-voiceover). Delivery guidance is plain-text and caption-safe; it does not automatically change the speech model, add audio tags, or generate extra paid takes.

With `JEV_API_KEY` configured, the writer first proposes 4–6 evidence-linked angles covering practical fit, use cases, capabilities, stack, and documented limitations. JEV evaluates each angle through OpenRouter's System One endpoint, following the `state`/`questions` contract used by `devloot-core`. Only supported judgments with coherent probabilities and confidence of at least 0.7 enter the writing brief. Missing, malformed, or uncertain answers remain unknown; model judgments are advisory and are not independent verification. The same evidence/model/rubric is cached for 24 hours; changed evidence invalidates the cache. Request, response, returned model ID, and results are recorded under the project's `assessments/` artifacts. The editor exposes the assessment. No software is installed or executed for research. A configured assessment failure keeps the existing scenes and reports the error. Without the key, source-based script writing continues without JEV.

Openings address the viewer directly with a concrete “Want to…?”, “Tired of…?”, or “Sick of…?” question, or lead with a direct useful outcome. The repo is introduced immediately afterward. Drafting, editorial review, and length correction share this guidance. Costs, quantities, and local-execution claims still require source support.

Contributor counts and bot/account-list narration are excluded from automatic scripts. People are optional context; a concrete feature or useful limitation should earn the runtime. Stars are optional, not a mandatory scene.

These are runtime instructions, not just documentation. Edit the files to tune the writer; each generation records their content and hashes in its script recipe. Code blocks and package tables are omitted from the writing input. The writer introduces what viewers can build or accomplish, rather than explaining syntax or setup commands. The CTA supplies the keyword for [automatic Instagram replies](docs/instagram-publishing.md#automatic-comment-replies) when the worker is enabled.

Repository imports now use the configured GitHub token/App. Before writing, the studio refreshes stars, forks, topics, primary language, repository age, archive status, last-push time, the public owner profile, and contributor accounts. Contributor collection is bounded to three pages of 100 accounts; a capped count is labeled “at least.” Accounts can include bots and are not an active-maintainer count. Owner profiles are labeled as repository owners, not assumed to be original creators. Failed profile/count refreshes retain older dated source views when available and emit research warnings. **Refresh sources** updates this evidence without rewriting your script or generating speech. README evidence stays pinned to the imported commit. Metadata is timestamped separately; failed refreshes use only the previous dated snapshot and include a warning in the prompt/recipe. Stars never stand in for users or growth. An App without Contents permission can fetch the public README anonymously. Private repositories remain rejected.

Generated scenes select source IDs from an evidence catalog; the application attaches the original excerpts. They must have valid source references, fit the word budget after the application attaches the topic-specific CTA. Missing CTAs are appended locally; capitalization, quotes, and punctuation variants of the standard closing line are normalized without rejecting the script. Invalid output keeps the old script and saves the provider response for inspection. This provenance check is not a semantic fact checker; review claims before publishing. The writer makes a draft and one editorial pass to remove unsupported claims, code walkthroughs and repetition while keeping brief, documented stack and community context. Validation failures receive focused corrections, including a constrained paragraph format for length errors: the app edits one scene at a time within a provider-enforced word range and sentence ending, preserving the other scenes and their evidence. It then checks the complete narration including its CTA, with at most nine script requests in total (draft/review and up to seven scene edits); non-length validation failures stop after the initial four attempts. Correction progress appears within the same video job; a successful correction continues directly to narration and rendering. An already validated draft is retained if later editorial rewrites cannot pass validation. OpenRouter can charge for each request. Network/provider failures and paid speech are never retried automatically.

For local writing, start Ollama, install a model supporting structured output (the tested local setup uses `qwen3.5:9b`), and set `OLLAMA_MODEL` in `.env`. Restart the studio after configuration changes. Existing edited scripts remain intact; select Ollama in **Edit scenes and settings** and generate a new script when ready.

## Storage and reproducibility

`data/studio.sqlite` stores projects and jobs. `data/artifacts/` stores captures, provider responses, narration, subtitles, intermediate clips, and exports. Everything in `data/` is ignored by Git.

- Repository contents are fetched at a specific commit. Metadata is timestamped at import.
- Captures are cached from their source content and capture-template version.
- Each README scene captures its chosen section plus surrounding editorial context. Scrolling starts after a one-second reading hold, eases at no more than 130 px/s, and settles before the cut. A scene makes one pass; it never loops back to the top. Repeated views continue from their previous position, while new sections use their own capture. Profiles and contributor snapshots hold still. Short picture-only dissolves preserve caption timing.
- Captions use a large two-line dark-backed style. The accent moves to the spoken word while the full phrase stays visible. ElevenLabs character timestamps are retained as word timings, including when short caption phrases are merged. Brief word gaps stay highlighted; longer pauses clear the accent. Silent drafts estimate word timings. Cached speech alignment can be re-typeset without another ElevenLabs call, and a narrated export fails clearly if word timestamps cannot be recovered rather than guessing them.
- Narration is cached by text, voice, model, and voice settings. Caption styling and visual changes do not incur new speech generation.
- Identical exports return the existing artifact. Final renders validate the narration cache against the current script.
- The worker serializes jobs, locks projects while working, and uses revision checks to prevent stale editor saves.
- On restart, pending/running jobs become **interrupted**. Completed files remain cached; start the operation again to reuse them. Paid requests are never retried automatically.
- On an ambiguous speech timeout, a `pending.json` marker blocks another paid request for the same narration. Inspect ElevenLabs history first. If you have established that a retry is appropriate, remove only that cache entry's `pending.json` and retry. A successfully received `response.json` is reused without another API call.

Keep `data/` when moving the studio to another machine. Old exports remain available on disk even when the UI shows only the latest one. Intermediate files are retained for debugging; automatic retention/cleanup is not implemented yet.

## Current scope

- Public GitHub repositories, one imported URL at a time. Multiple projects can queue jobs behind the single worker.
- English-first, 1080 × 1920, 30 fps. Bundled Latin fonts; broader script/font coverage is future work. Starter narration extracts complete prose sentences and omits code blocks/tables; review it before generating speech.
- README visuals are **sanitized, locally typeset source snapshots**, with a GitHub-like dark treatment. They are not pixel-identical recordings of github.com. The capture begins with the selected section and includes up to two surrounding editorial README sections, so scrolling reveals real content. Installation, contributor lists, roadmap and sponsor sections are excluded from automatic surrounding context. Public owner and contributor snapshots use actual GitHub profile avatars, clearly labeled dates, and source links.
- README images from selected GitHub/CDN hosts are allowed. Other external images, executable markup, and arbitrary page scripts are excluded.
- Captures are capped at 6,000 pixels high per selected section. Choose another section to feature later material.
- Animated GIF/video demos are flattened by screenshot capture. Upload your own browser recordings through the scene visual controls; automatic demo recording is not implemented.
- No automatic repository installation, batch URL import, or multi-machine workers. Instagram publishing and comment replies support one configured account.
- Unrecognized licenses are surfaced for review. A public repo is not automatically labeled open source.

## Verify

```sh
npm run check
npm test
npm run test:music
npm run test:render
npm run build
```

The unit suite covers import boundaries, sanitization, timestamp/caption conversion, narration cache invalidation, provider caching, uncertain billing outcomes, and hallucinated evidence. Provider tests use mocks and never spend credits.

`test:render` uses real Chromium and FFmpeg in a temporary directory to capture a synthetic README, create silent and audio exports, inspect dimensions/duration/audio/subtitles, and verify export reuse. It also checks a music export preserves narration timing. `test:music` measures speech ducking, fades, and looping with synthetic tones and checks upload validation/caching. These checks never call ElevenLabs; temporary files are removed afterward.

## Source map

- `src/`: React workbench, project library, queue, connections, and styling.
- `shared/types.ts`: shared models and request validation.
- `server/repository.ts`: pinned GitHub import and README sanitization.
- `server/providers.ts`: script providers and speech-provider routing.
- `server/local-voice.ts`, `server/voicestudio-service.ts`: local speech caching, measured captions, and on-demand lifecycle.
- `server/timeline.ts`: scene timing, caption segmentation, subtitle export, cache fingerprints.
- `server/render.ts`: source capture, caption typography, FFmpeg composition and verification.
- `server/music.ts`: local audio import, normalization, and narration/music mixing.
- `server/store.ts` / `server/jobs.ts`: SQLite state and persistent job history.
- `server/index.ts`: localhost API and web server.

See [the production brief](docs/production-brief.md) for the reference style and first-version acceptance checks.

## Trend discovery (no AI)

Open **Trends** in the sidebar. The collector starts with the server and keeps working when the browser is closed. Save repositories for later, dismiss irrelevant finds, and use **Import to studio** to create a normal video project. Already imported repositories are hidden by default; enable **Show imported** to reopen their projects. Importing never automatically generates scripts, speech, or video.

Set `GITHUB_TOKEN` in `.env` and restart for full mode: up to **300 active repositories checked every 15 minutes**, plus up to 50 quieter candidates per cycle on a daily rotation. A token with public repository metadata read access is sufficient; no write permissions are needed. The token stays server-side. Without it, limited mode tracks **10 repositories every 30 minutes**, with a small Trending enrichment budget to stay below anonymous limits. Other software on the same IP can share that anonymous budget.

Every 30 minutes, four searches rotate across new repositories, developer tools, self-hosted apps, automation, TypeScript, Python, and Rust, using different age/star ranges. Daily and weekly GitHub Trending pages are checked hourly. Scraper errors are displayed without disabling API discovery. Only a conservative allowlist of common OSI licenses is admitted; some valid open-source licenses are intentionally missed in this MVP. Forks, archived, private, and disabled repositories are excluded. Coverage is a bounded sample, not all of GitHub.

The collector stores timestamped star/fork counts in `studio.sqlite`. Growth is **net stars**, not individual star events. Windows require actual observations near the 1h, 6h, and 24h boundaries; the UI displays a dash until that history exists. “Emerging” requires at least 20 net stars over roughly one hour and at least 3× the preceding five-hour rate (with a one-star/hour floor). Ranking combines hourly growth, capped acceleration, and relative growth. No historical momentum is fabricated on the first run. Data older than two hours is marked stale.

Saved repositories get priority; new candidates get a six-hour observation opportunity before ranking takes over. Pause/resume, saved/dismissed decisions, scheduling, and rate-limit cooldowns survive server restarts. Requests are serialized with timeouts, budget reserves, and exponential failure backoff. **Check now** respects the scheduled interval and cooldown, so it cannot bypass the request budget. Snapshots are retained for eight days; inactive unsaved discovery records expire after 30 days. Set `TRENDS_ENABLED=false` and restart to disable collection entirely.

For all-day collection, run the [standalone trend collector on Railway](docs/hosted-trends.md) and point the studio at it. In local mode, the collector runs whenever the studio is running and the computer is awake.

### GitHub App authentication

The collector also supports a GitHub App installation and renews its one-hour installation tokens five minutes before expiry, on demand. It shares concurrent refreshes and retries a rejected token once with a fresh token. Installation tokens stay in process memory; they are never saved to SQLite, sent to the browser, or logged. Authentication failures appear in the collector status with retry backoff.

Set `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_PRIVATE_KEY_PATH` (an absolute path to the private PEM), and `GITHUB_APP_INSTALLATION_ID` in `.env`. If the installation ID is omitted, the server can discover a single active installation; multiple installations require an explicit ID. App authentication takes precedence over `GITHUB_TOKEN` when configured. Keep the key outside the checkout and artifact directory, with file permissions `600` and parent directory permissions `700`. An example location is `~/.config/devloot-video-studio/github-app.pem` (use the expanded absolute path in `.env`).

For public repository search and metadata, the collector requests an installation token with no additional permissions (`permissions: {}`). No repository write access is needed. Configure `TRENDS_MAX_REPOS=800` for an 800-repository active watchlist every 15 minutes, approximately 3,200 tracking requests/hour before discovery and quieter candidate checks, within a standard 5,000/hour installation allowance. The limit is configurable from 1 to 1,000 (default 300); anonymous mode remains capped at 10. GitHub response headers and cooldowns remain authoritative. Restart the studio after configuration changes.

## Instagram publishing

Open **Instagram** in the sidebar to publish or schedule a finished video through Meta’s API. Review the exact export and caption, verify the connected account, then choose **Publish Reel now** or **Schedule Reel**. Rendering never publishes by itself.

Configure `INSTAGRAM_ACCOUNT_ID` and `INSTAGRAM_PAGE_ACCESS_TOKEN` in `.env`, then restart. This uses a professional Instagram account linked to a Facebook Page and the Facebook Login for Business flow, which supports uploading local MP4s without public hosting. Tokens remain server-side.

Schedules and posting history persist in SQLite. Keep the studio running and the computer awake; overdue queued posts run when it restarts. Duplicate exports are blocked, and uncertain publish results require a status check instead of an automatic retry.

Enable `INSTAGRAM_COMMENT_REPLIES=true` with a Unified Login system-user token or a Page token that can manage comments and send private replies. The studio watches new Reels with a keyword invitation and a published guide URL, sends the repo and guide by DM, then confirms in the comments. [Instagram setup, scheduling, and recovery](docs/instagram-publishing.md)

### GH Archive discovery

The Trends page also streams one recent [GH Archive](https://www.gharchive.org/) hourly gzip file, without AI or a paid data service. It ranks repositories with star/fork events from at least two distinct accounts, then queues up to **100 previously unknown candidates**. GitHub verifies up to **25 per collector scan**, using the existing token/App, license filters, and rate-limit backoff. Event counts never become displayed star gains. Unsupported or unavailable candidates are remembered for 24 hours to avoid repeatedly spending requests on them.

New candidates get six hours of fast-watchlist priority, below saved and currently growing repositories. Quieter repos enter a daily rotation, with up to 50 checked per scan; a gain of 20 stars since a slower check gives them another six-hour priority window. Capacity still applies, so priority does not guarantee a slot. Large pools can take longer than a day to rotate.

Archive status, the last processed UTC hour, event counts, pending verification, failures, and a **From GH Archive** filter appear in Trends. The archive cursor and pending queue survive restarts. Pause stops downloads as well as GitHub polling. Archive errors retry independently without disabling ordinary GitHub collection.

Archives run roughly 1–2 hours behind current activity. After downtime, discovery resumes at the recent hour rather than backfilling missed files; a fresh hourly batch replaces stale pending candidates. This is sampled discovery, not comprehensive GitHub coverage. Downloads are capped at 256 MiB compressed / 2 GiB expanded, three minutes, two million events, and 100,000 candidate repositories; a failed or oversized file is never marked complete. Raw archives and account identities are not retained.

Enabled by default when GitHub authentication is configured. Set `TRENDS_ARCHIVE_ENABLED=false` to disable archive downloads. The server and computer must remain running.

## TikTok uploads and performance

Use **Render TikTok copy** in the Workbench to export without the studio watermark, then open **TikTok** to upload now or schedule inbox delivery. TikTok notifies you to finish editing, apply the caption and AI label, and publish in its app. This uses the official Upload API; private team utilities are not eligible for public Direct Post under TikTok's published guidelines.

The **Performance & experiments** tab tracks API views, likes, comments, and shares alongside each export's hook, script configuration, voice, music, duration, CTA, and experiment tags. Enter watch time, completion, saves, profile visits, and video-attributed followers from TikTok Studio. Compare actual 24-hour or seven-day observations; unknown metrics stay blank. Raw snapshots can be exported as JSON.

Configure `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET` in `.env`, register the displayed Desktop Login Kit callback, then use **TikTok → Connect TikTok**. The studio handles authorization, private token storage, and automatic renewal. Existing manually supplied account tokens are also supported. Keep the studio running for scheduled uploads and hourly metric collection. Final posting still requires action in TikTok. See [TikTok setup, experiments, and recovery](docs/tiktok-publishing.md) for permissions, supported metrics, and limitations.

## Companion blog articles

The Workbench can generate an in-depth DevLoot article for the same repository, either after a video or with **Generate video + article**. It researches documents at the video’s pinned commit, writes and edits with the selected model, and exports a local preview, Markdown, HTML, SEO metadata, source notes, and a draft-only Ghost API payload. Existing narration, scrolling footage, and JEV music remain independent. Nothing is published automatically.

See [the blog workflow](docs/blog-pipeline.md) and [the blog editorial skill](.agents/skills/devloot-blog-editorial/SKILL.md). Use `npm run export:blog -- <project-id> <draft-directory>` to copy a current draft into the local blog worktree for review.
