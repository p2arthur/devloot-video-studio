# Repository video → DevLoot article

The Workbench has **Generate article draft** for existing videos and **Generate video + article** for new projects. Sprint 1 links to the current companion draft. Both use the selected writing model and the existing persistent worker. The combined job checkpoints the video before writing, so an article failure does not discard the render. An unchanged article is reused; scene/repository/model changes create a new version. Music and video settings remain independent.

## Editorial sources

The [blog editorial skill](../.agents/skills/devloot-blog-editorial/SKILL.md) is loaded for every draft and editorial pass. Changing the skill invalidates the generation cache while preserving older artifacts. The [editorial reference](blog-editorial.md) links to published examples.

Research uses the video's pinned README plus up to five additional files from the same Git commit, prioritizing setup, architecture, contribution instructions, dependency manifests, and the license. The source file list, excerpts, retrieval dates, prompt, and model responses are retained with every draft. The current implementation does not crawl external documentation sites, execute installation commands, or conduct SERP/keyword-volume research. Missing or excerpted documents are reported. Insufficient research blocks generation.

A focused search intent and useful original explanation come first. Drafts include a title, slug, meta title, meta description, excerpt, contextual internal links where appropriate, and direct source links. If a verified Pro tool helps with the reader's recurring task, the editor can include one optional recommendation after the opening. Ordinary repository discovery and use need no product link. They explain a worked scenario, documented setup, tradeoffs, and contribution steps. A separate editorial pass checks the draft against those sources, removes speculative consequences and repetition, and improves the practical workflow. It is still model-assisted editing, not independent factual verification. No word count is presented as a ranking requirement. Guidance: https://developers.google.com/search/docs/fundamentals/creating-helpful-content.

## Outputs and Ghost handoff

Each version lives in `data/artifacts/<project>/blog/<version>/`:
- `article.md`: editable article with sources.
- `article.html`: sanitized body, without a duplicate H1.
- `preview.html`: readable local preview, marked noindex.
- `ghost-draft.json`: **Admin API request body**, with `status: draft`, HTML, slug, excerpt and SEO metadata.
- `manifest.json`: source records, SEO intent, quality checks, video association, and publication status.
- `research.json`, `request.json`, `response-*.json`: reproducible research and generation records.

Ghost already owns author identity, canonical URLs, publication dates, structured data, RSS, and sitemaps. The pipeline does not fabricate or override those. It does not publish, schedule, send email, or create a remote Ghost draft. Open the HTML/Markdown in the editor, or use the payload with an authorized Ghost Admin integration at `POST /admin/posts/?source=html`. This is not a database-import file. The actual DevLoot Ghost admin is protected by its existing SSO gateway; no alternative credentials or proxy bypass were added. See https://docs.ghost.org/admin-api/posts/creating-a-post.

For a local handoff into the blog worktree:

```sh
npm run export:blog -- sprint-1-s1-01 /absolute/path/to/devloot-core/ops/blog/drafts
```

This copies only generated article files into a versioned directory, preserves old drafts, and never contacts Ghost. Review and edit before publishing. Select the intended author, check the canonical slug and duplicate topics, confirm links and claims against the full current sources, and verify the final Ghost-rendered page after publication. The automated source-ID/link/code checks do not prove factual accuracy or successful execution. Publication is independent of the four-a-day TikTok schedule.

## Editorial revisions

`PUT /api/projects/:id/blog` accepts `{revision, article}` with the same structured article fields stored in the manifest. It requires the current project revision, rejects a busy or stale project, validates source references and content, and writes a new draft version with `editedFrom` provenance. It preserves the model's original output and the video. An unchanged generation request reuses the edited version. Markdown and HTML can also be edited directly in Ghost; no remote update is performed by this endpoint.
