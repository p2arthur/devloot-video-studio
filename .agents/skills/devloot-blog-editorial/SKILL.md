---
name: devloot-blog-editorial
description: Draft, revise, and review DevLoot blog posts, open source guides, and long-form repository companions. Use for search intent, actionable examples, source checks, Ghost metadata, and reader-specific next steps for Radar Weekly, bounty discovery, or DevLoot Pro. Keep video narration and DM quick-starts separate.
---

Write to the developer or maintainer trying to make one decision or complete one task. Open with the answer and the result they can expect to produce. Use direct, plain language. Let the reader's task determine the order of the sections.

## Make the guide worth opening

- Pick one reader, task, and search query. Compare against related posts before creating a new angle; a reader should know why to click this one. Treat the query as a hypothesis unless you have search data.
- Build around one small worked example, such as a request and response, a reproduction with expected and actual behavior, or a sample issue with acceptance criteria. Give the reader something reusable and a check that tells them when it worked. Label hypothetical examples. Prefer a short, complete example to a tour of features.
- Choose the documented route that matches the task: hosted use, package integration, self-hosting, or upstream development. Keep prerequisites, steps, and the expected result together. If the docs omit a step, point to what the reader must check. Where useful, explain the tradeoff that would send the reader to a different route.
- Give contributors a practical next move only as far as the evidence supports it. Never imply that a project is taking contributors, an issue is available, or a bounty will pay without checking. For a maintainer guide, include an artifact they can use with their team.
- Cite primary sources near the claims. Repository steps must come from the pinned evidence; code blocks must be verbatim. Separate documented behavior from your advice and from anything actually tested. Never turn a README review into a test report, a missing feature into an impossibility, or a roadmap into a commitment. Check changing facts or leave them out.

## Search and publication

Before proposing a search-led post or refresh, record the reader’s question, the canonical URL already appearing for it, the Search Console date window, query and page filters, clicks, impressions, CTR and average position when available. Distinguish preliminary 24-hour data from completed dates. Check both directions: which queries show a page, and which pages show for the same query. Retain repository names that express the task. Report site-brand navigation separately. Query rows can omit searches; attribute clicks only at the granularity reported.

Use that brief to choose a refresh, a contextual link, a distinct new guide, or time to observe a recent edit. Name what the existing page still leaves unanswered. Keep a new angle with no direct query evidence labeled as an editorial hypothesis. When Studio receives only pinned repository sources, keep that limitation visible in editorial notes and verify demand against Search Console at publication. Use natural anchors, verify each live destination, and record the metric and date against which the change can later be judged.

- Write the H1, meta title, description, and opening to answer the same search intent. Use the repo name and task where natural. Make the meta description a complete sentence or two that describes the actual takeaway. Write a short, readable slug for a new post; preserve the published slug when revising.
- Use descriptive headings and link to relevant companion guides at the point where the reader needs them. Avoid repeating the excerpt in the opening. Length, FAQ markup, and keyword repetition are not ranking shortcuts.
- Let Ghost handle the canonical URL, dates, author, and structured data. Keep existing bylines and published URLs on revisions. For publication review, verify the body and excerpt, citations, internal links, archive placement, and rendered title and description. The Studio saves drafts.

At publication, look for an older guide whose existing prose raises the question the new article answers. Record the source URL, exact unlinked phrase and destination in the editorial notes. Once the destination is public, link the phrase in Ghost and check both rendered pages. When several destinations fit, use Search Console impressions and query position to choose. When there is no natural mention, record that and use a related-reading card. Preserve the primary archive tag and put the matching private `#reading-…` topic immediately after it. Choose a topic whose other guides a reader would actually want next.

## Give the reader a reason to take the next step

Keep the result the title promised available in the guide. When adding depth, answer the next question a reader is likely to face. Show a realistic failure, the observable clue that distinguishes it from another cause, and what to try next. Label a walkthrough based on documentation accordingly.

Choose the closing action by asking what someone who just finished the task would want tomorrow. A developer trying a repository may want another useful tool on Friday. Someone looking for paid work can inspect a current bounty immediately. A maintainer choosing a workflow may benefit from a specific product link. Keep secondary destinations quiet and let the existing article template supply the signup form and trends invitation.

During Ghost publication, use a short excerpt from a verifiably published Radar Weekly issue when relevant. An alternative is a clearly labeled Radar observation with the repository, snapshot date, measurement window, and one practical reason to look. Check the source and retain it with editorial notes. An appearance in Radar does not establish inclusion in a particular email issue. When the only evidence is a README, use the theme’s standard invitation. Never invent rankings, subscriber counts, endorsements, or urgency.

The article theme reads the description of an internal tag named `#radar-example-<repo>` as the sample beside the form. Use one such tag per sampled article and plain text in its description. For example, a verified T3 Code observation can connect star growth with picking up an agent session from a phone. Use `#bounty-board` when browsing funded listings is the reader’s next step. Preserve existing tags and check the rendered closing on mobile. Studio drafts can leave these publication choices to the editor.

For a conversion review, compare sessions that saw the form with sessions that submitted a request. Use the subscription record to count confirmations separately and identify which stages support article-level attribution. With little traffic, pool related guides, report the counts and avoid naming a winning headline from a handful of visits.

## Recommend DevLoot Pro when it fits

The free workflow must stand on its own. If the article leads to a recurring task that a current Pro tool addresses, add one brief, optional recommendation after the reader has enough to do the task. Link the tool's benefit in context to [DevLoot Pro](https://devloot.xyz/premium). If the body already has a Pro link, keep or improve it instead of adding another. Omit the link when there is no clear fit. General repo discovery and bounty browsing do not need Pro.

- **PR Gate:** A second pass for readers who regularly review pull requests. Flags potential bugs, security concerns, and failing CI for review. The team still runs its checks and decides what merges.
- **Quick Organizer:** For maintainers with an existing issue or PR backlog. Helps categorize work and flag issues that need clearer scope before someone takes them on.
- **Project Planner:** For maintainers turning a release goal into scoped GitHub issues. The team reviews the proposed tasks and acceptance criteria.

Use the supplied product link and these narrow product claims. Don't add prices, trials, guarantees, or invented integrations. The third-party repository and DevLoot Pro are separate products. Keep Pro out of the title, search metadata, opening, and instructions for using the repository. Skip the video's comment or DM CTA.
