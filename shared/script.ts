export const minimumVideoSeconds = 55;
export const defaultTargetSeconds = 60;
export const tiktokBioCta = 'The repo link and quickstart guide are in my bio.';
export const followBanner = { title: 'Follow for more', subtitle: 'open source projects explained.', seconds: 3.25 };
export const instagramFollowCta = `${followBanner.title} ${followBanner.subtitle}`;
const followCtaEnding = /\bfollow for more (?:open source projects explained|open-source tools you can try on your own projects)[.!?]?\s*$/i;
export const endsWithFollowCta = (text: string) => followCtaEnding.test(text);
export const isFollowCta = (text: string) => /^follow\b/i.test(text.trim());
export const repoLinkCta = (keyword: string) => `Comment "${keyword}" and I'll DM you the repo link and a quick-start guide.`;
export const normalizeSpokenNarration = (text: string) => text.replace(/\breadme\b/gi, 'read me');
const repoLinkInvitation = /\bcomment\s+["'“‘]?([a-z0-9-]+)["'”’]?\s+(?:down\s+below\s+to\s+get\s+the\s+repo\s+link|and\s+I['’]ll\s+DM\s+you\s+the\s+repo\s+link(?:\s+and\s+a\s+quick[- ]start\s+guide)?|for\s+(?:the\s+)?repo\s+link(?:\s+and\s+(?:a\s+)?quick[- ]?start(?:\s+guide)?)?\s+by\s+DM\b)/i;
export const repoLinkCtaEnding = new RegExp(`${repoLinkInvitation.source}[.!?]?[\\s"'”’]*$`, 'i');
export const repoLinkKeyword = (text: string) => repoLinkInvitation.exec(text)?.[1].toLowerCase();

/** A short, source-backed topic; the repository name is the safe fallback. */
export function repositoryCommentKeyword(repository: { name: string; description: string; sections: { text: string }[] }, proposed?: string) {
  const keyword = proposed?.trim().toLowerCase().replace(/^["'“‘]|["'”’]$/g, '') || '';
  const words: string[] = `${repository.name} ${repository.description} ${repository.sections.map(s => s.text).join(' ')}`.toLowerCase().match(/[a-z][a-z0-9-]*/g) || [];
  if (/^[a-z][a-z0-9-]{1,23}$/.test(keyword) && !['devloot', 'github', 'repo', 'readme', 'comment', 'the', 'this', 'project'].includes(keyword) && words.includes(keyword)) return keyword;
  return repository.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'repo';
}
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
export function scriptWordBudget(targetSeconds: number) {
  const target = Math.max(minimumVideoSeconds, targetSeconds);
  return { min: Math.max(149, Math.ceil(target * 2.5)), max: Math.ceil(target * 2.9) };
}

/** The application formats the invitation and replaces an old keyword without duplicating it. */
export function withClosingCta(narration: string, ctaText: string) {
  const text = narration.trim();
  if (text.toLowerCase().endsWith(ctaText.toLowerCase())) return text;
  const ending = repoLinkCtaEnding.exec(text) ?? (ctaText === instagramFollowCta ? followCtaEnding.exec(text) : null);
  if (ending) {
    const prefix = text.slice(0, ending.index);
    // Keep a natural inline invitation, e.g. “If this looks useful, comment…”.
    const cta = prefix.trim() && !/[.!?]\s*$/.test(prefix)
      ? ctaText[0].toLowerCase() + ctaText.slice(1) : ctaText;
    return prefix + cta;
  }
  return text ? `${text}${/[.!?]$/.test(text) ? '' : '.'} ${ctaText}` : ctaText;
}

export const withRepoLinkCta = (narration: string, keyword: string) => withClosingCta(narration, repoLinkCta(keyword));

/** Keep the caption editable and reserve space for the complete DM invitation. */
export function withInstagramGuideCaption(caption: string, keyword: string) {
  const existing = repoLinkInvitation.exec(caption);
  if (existing) {
    const end = existing.index + existing[0].length;
    const rest = caption.slice(end).replace(/^[.!?]/, '');
    const replaced = caption.slice(0, existing.index) + repoLinkCta(keyword) + rest;
    if (replaced.length <= 2200) return replaced;
    caption = caption.slice(0, existing.index) + rest;
  }
  const cta = repoLinkCta(keyword);
  const body = caption.trim().slice(0, 2200 - cta.length - 2).trimEnd();
  return [body, cta].filter(Boolean).join('\n\n');
}

/** Upgrade recognized studio invitations while preserving custom endings. */
export function upgradeRepoLinkCta(text: string) {
  const ending=repoLinkCtaEnding.exec(text.trim());
  return ending ? withRepoLinkCta(text, ending[1].toLowerCase()) : text;
}
