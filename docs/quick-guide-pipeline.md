# Repository quick-start guides

Instagram narration ends with an invitation to follow by default. The post caption uses the video's topic keyword to offer the repo link and a quick-start guide:

> Comment "arrow" and I'll DM you the repo link and a quick-start guide.

Full video jobs generate the guide before captures, narration, and rendering. Final and TikTok render jobs also ensure a current guide exists. Guide failures stop those jobs. A separate **Generate guide only** action in the workbench produces the companion without rendering a video. Blog articles remain a separate, longer deliverable.

Guides target 150–250 words: what the repo helps with, three or four practical first steps, and a meaningful caveat. Research uses the video's pinned README and additional repository documents. An editorial pass checks that the steps follow the video’s task through one practical workflow, preferring a documented hosted app when installation is unnecessary. Each section cites source IDs; inline code and commands must occur verbatim in its cited sources. No commands are executed. Drafts still need editorial review for correctness and usability.

Artifacts live under `data/artifacts/<project>/quick-guide/<version>/`: readable `preview.html`, `guide.md`, complete `dm-reply.txt`, and a source/validation `manifest.json`. Request and response files support review. The downloadable reply contains the repository URL and guide text for manual use. [Instagram automatic replies](instagram-publishing.md#automatic-comment-replies) use the published guide URL you save in the studio.

Unchanged guides are reused when all output files exist. Changing the repository snapshot, narration, evidence, angle, caption keyword, or writing model requires a new guide. Old artifacts remain available. Editing the CTA does not itself regenerate media; existing exports retain their old narration until a new generation is explicitly started.
