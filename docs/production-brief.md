# Repository short — production brief

## Reference

The user supplied `WhatsApp Video 2026-11-07 at 11.59.18 AM.mp4`: a 51.625-second phone recording containing approximately 37 seconds of a repository short, followed by its loop. The analyzed footage features OmniGet, scrolling GitHub README content, benefit-led narration, short uppercase captions, and yellow-green word emphasis.

The target is that editorial format, using original narration and DevLoot branding. Phone status chrome, the social app interface, engagement counts, and the original creator's watermark are not part of the export.

## Direction

- Audience: developers and people discovering useful open-source software.
- Remembered idea: one concrete reason this repository is useful.
- Default length: roughly 55–65 seconds, with a 60-second target and 150–174 spoken words. Replace repeated features with useful context rather than extending the video.
- Format: 1080 × 1920 at 30 fps.
- Visual source: the repo header and a README image when available for the first 24 frames, then the selected source or scene visual.
- Caption treatment: IBM Plex Sans Semibold, uppercase white, a near-opaque dark backing, and at most two lines. The lime accent follows the currently spoken word using ElevenLabs character timestamps, retained as word timings even when phrases are regrouped. Keep the full phrase and its layout stable while the accent moves. Keep emphasis through gaps of up to 0.22 seconds between words; clear it during longer pauses. Silent drafts estimate word timing from the script. Aim for up to five words / 32 characters per cue. Keep brief pauses covered so captions do not flicker between phrases.
- Camera: one source-specific pass per scene, eased to a peak speed of 90 px/second, with a one-second reading hold at each end. Never loop back through a page. Capture only the selected section; hold owner/profile and contributor snapshots. Use a 0.3-second picture-only dissolve between scenes and preserve narration timing.
- Narration: continuous ElevenLabs take; precise caption alignment; reuse audio across visual edits.
- Audio: ElevenLabs narration with optional locally uploaded background music. Normalize the music, start at −18 dB, lower it during speech, and fade both ends. Loop short tracks to fit the narration. Music settings do not alter speech timing or require regenerated narration. Silent drafts remain silent.

## Current editorial structure

Sprint 1 uses a result-first, workflow-problem, unexpected-capability, or audience-fit opening. Communicate one supported result in roughly three seconds. Name the repository and deliver a supporting detail by roughly eight seconds. Develop one scenario, a distinctive capability, and a useful limitation or fit assessment. Stack and people context are optional. Instagram narration closes with an invitation to follow by default, and the caption carries the guide keyword. A selected sprint closing invitation takes precedence.

| Beat | Approximate time | Purpose |
| --- | --- | --- |
| Opening | 0–3s | A supported useful result, spoken over the scrolling README |
| First support | 3–8s | Name the tool and explain the capability |
| Scenario | 8–25s | One concrete application |
| Distinctive capability | 25–42s | Show or explain what makes it useful |
| Fit assessment | 42–54s | A documented limitation or audience decision |
| Takeaway | 54–65s | A useful conclusion and one invitation |

These are editorial targets, not hard timing guarantees. Final boundaries follow actual narration. The default opening uses narration and word-highlighted captions over the README, matching `openclaw-final.mp4`. The additional three-second headline is optional and disabled for new projects and Sprint 1. The renderer extracts an eight-second opening preview. Uploaded scene recordings or images replace the README picture without changing narration timing; short clips hold their final frame and their audio is removed. Source notes stay in the recipe. Uploaded visuals are user-provided proof material, not automatically verified demonstrations.

## Spoken introductions

The user requested introductory, more fun copy. Write as a developer showing a friend a useful repo. Identify the project and what it does immediately, explain one useful mechanism, and finish with a specific documented example to try. One everyday comparison can help explain a technical idea. Humor must not replace the explanation or imply unsupported results.

The writing guidance in `server/script-style.ts` is adapted from [antislop-copywriting](https://github.com/miqdadbadjuber/anti-slop/tree/9504989f162a92b1996853eccbb3d8a86e73df68/skills/antislop-copywriting). Both Ollama and OpenRouter receive it alongside the factual-source rules. The application keeps this concise prompt locally; it does not download or execute skills during generation. The writer makes one draft and one bounded editorial pass; runtime skills and a worked example are loaded from `.agents/skills/`.

Keep narration in sentence case and ordinary punctuation. Uppercase captions remain a rendering treatment from the user's video reference, not shouting in the spoken script. Avoid narrated code, shell commands, README section labels, invented tests, popularity claims, and generic hype. Check every scene against its exact saved evidence excerpt.

The React and Nest sample scripts were rewritten locally into 95-word and 100-word introductions, respectively. React introduces components and gradual adoption before inviting the viewer to change the greeting example. Nest introduces a backend framework, uses labeled drawers to explain organization, and points to its small example. The saved snapshot supplies the facts; these are editorial rewrites, not claims of independent testing. Previous project snapshots and script payloads are retained in ignored `data/reviews/brisk-intros/`.

## Review fixes from React and Nest drafts

The React draft jumped at approximately 4.35s, 14.91s, and 27.34s; the Nest draft at 9.04s, 18.78s, and 27.88s. Each scene previously restarted from its own capture instead of continuing the camera position. Captions were condensed 64px text over dense README/code content, with several short single-word cues and small blank gaps.

The renderer now records section coordinates alongside source images, preserves position for repeated views, and cuts deliberately to distinct source views. Captions use an 80px starting font size, fit within two lines, and sit on a dark panel above the lower platform controls. Existing narration audio is reused while captions are re-typeset from saved timestamps. Starter scripts now use complete prose sentences, excluding code blocks, tables, and headings; existing project scripts are preserved.

## Required review

- Every factual claim has source evidence; unsupported claims are removed or corrected.
- Do not imply the software was tested when only documentation was inspected.
- Do not equate public GitHub access with an open-source license.
- Check first, middle, and last frames for each shot, caption legibility, clipping, asset loading, and motion continuity.
- Inspect subtitle timing and audio presence on final exports.
- Re-render visual changes from cached narration without paid API calls.
- The JSON manifest, screenshots, audio and caption timing are saved with the output.

## First-version limits

Captures currently use sanitized locally rendered README content, not the live GitHub page layout. Scene recordings and images can now be uploaded. Automatic recording of arbitrary repository demos remains outside this version. A silent draft is an explicit visual review artifact; it is not represented as a finished narrated video.


## Nobelium review, November 8, 2026

The supplied 63-second revision repeated the Highlights source across three scenes. At 800 px/s, the camera repeatedly crossed into unrelated setup commands; around the later license scene, most of the picture was empty. The revised plan uses six distinct editorial beats, brief documented stack context, a dated contributor snapshot, and the public repository-owner profile. Owner status is not treated as proof of original creation. Counts include GitHub-listed bot accounts and are not presented as active maintainers. Keep the 55-second floor, but aim near a minute without filler.

## Sprint 1 launch plan

The studio has separate TikTok and Instagram plans for the same 20 researched repositories. TikTok launches November 9 at 09:00, 12:00, 15:00, and 18:00 **Vancouver time (UTC−7)**. Instagram production resumes November 10. The posting slots are exploratory and target English-speaking developers building web apps and side projects in North America.

Each calendar includes daily readiness and review blocks, with 24-hour and seven-day metric checkpoints. Use actual publication times for metrics when they differ from the plan. Public scheduling happens in the platform’s publishing tools.

Sprint projects keep a stable voice and use the existing JEV automatic soundtrack selection to match each repo and story. Keep music enabled, selection auto, at −18 dB with speech ducking. Review claims, opening, visuals, sound, and captions on the final export. Readiness is tied to the current render inputs; changing the picture, narration, or settings invalidates the old review. A planned slot is not a completed video.

The four first-day scripts were drafted from pinned sources. Remaining projects have full briefs and editable starter scenes; generate and review their scripts before narration. Sprint 1 uses scrolling GitHub README captures, not standalone screenshots or demo inserts. No generated script implies independent software testing.

## Confirmed visual direction, November 8, 2026

The user rejected the screenshot inserts and supplied `openclaw-final.mp4` as the reference. Preserve the GitHub README scroll throughout every video, the copper frame, and spoken-word caption highlights. Do not replace the document with standalone screenshots, marketing images, or demo clips. Keep opening titles disabled; deliver the hook through narration and captions. All 20 Sprint 1 exports must use this treatment.

## Narration, CTA, and music corrections

Pronounce README as “read me”; save that spelling in narration and aligned captions. TikTok ends with “The repo link and quickstart guide are in my bio.” The Instagram brief keeps a repo-specific comment invitation. Use the existing JEV soundtrack matcher and curated library for every video, with ducking under the voice. Do not disable music or replace the matcher with a manually selected common track. This CTA does not itself implement a DM delivery automation.


Music preference updated November 9, 2026 (Vancouver): use more energetic instrumentals. JEV automatic selection is limited to upbeat electronic, funk pop, and bright guitar/synth tracks. Calm tracks remain manual options. The fallback is Upbeat Corporate; keep -18 dB music with voice ducking.
