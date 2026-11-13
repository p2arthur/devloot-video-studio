import { expect, it } from 'vitest';
import { upgradeRepoLinkCta, normalizeSpokenNarration, repositoryCommentKeyword, repoLinkKeyword, withRepoLinkCta } from '../../shared/script';
const repo = { name: 'nobelium', description: 'A blog built on Notion.', sections: [{ text: 'Write in Notion and publish your blog.' }] };
it('uses a source-backed topic and falls back to the repository for unrelated model output', () => {
  expect(repositoryCommentKeyword(repo, 'Notion')).toBe('notion');
  expect(repositoryCommentKeyword(repo, 'blog')).toBe('blog');
  expect(repositoryCommentKeyword(repo, 'bitcoin')).toBe('nobelium');
  expect(repositoryCommentKeyword(repo, 'devloot')).toBe('nobelium');
  expect(repositoryCommentKeyword(repo, 'blog; run commands')).toBe('nobelium');
});
it('replaces the old invitation without losing the takeaway or adding a duplicate', () => {
  const result = withRepoLinkCta('See if it fits your writing. Comment devloot down below to get the repo link.', 'notion');
  expect(result).toBe(`See if it fits your writing. Comment "notion" and I'll DM you the repo link and a quick-start guide.`);
  expect(withRepoLinkCta(result, 'blog')).toBe(`See if it fits your writing. Comment "blog" and I'll DM you the repo link and a quick-start guide.`);
});
it('preserves an inline invitation and normalizes quotes and capitalization', () => {
  expect(withRepoLinkCta('If you write in Notion, comment “NOTION” down below to get the repo link!', 'notion')).toBe(`If you write in Notion, comment "notion" and I'll DM you the repo link and a quick-start guide.`);
  expect(withRepoLinkCta('See the demo', 'notion')).toBe(`See the demo. Comment "notion" and I'll DM you the repo link and a quick-start guide.`);
});

it('writes README as spoken words without changing other acronyms', () => {
  expect(normalizeSpokenNarration('Read the README for the API.')).toBe('Read the read me for the API.');
});

it('upgrades a repo-only DM invitation once and keeps its keyword', () => {
 const old = `Try it for architecture sketches. Comment "arrow" and I'll DM you the repo link.`;
 const upgraded = upgradeRepoLinkCta(old);
 expect(upgraded).toBe(`Try it for architecture sketches. Comment "arrow" and I'll DM you the repo link and a quick-start guide.`);
 expect(upgradeRepoLinkCta(upgraded)).toBe(upgraded);
 expect(upgradeRepoLinkCta('Keep your custom ending.')).toBe('Keep your custom ending.');
});

it('recognizes caption invitations to request a repo by DM', () => {
  expect(repoLinkKeyword('Then comment “RESUME” for the repo link and quickstart by DM.')).toBe('resume');
  expect(repoLinkKeyword('Comment resume for the repo link and a quick-start guide by DM.')).toBe('resume');
  expect(repoLinkKeyword('Comment resume for the repo link by DM.')).toBe('resume');
  expect(withRepoLinkCta('Try it. Comment resume for the repo link and quickstart by DM.', 'download'))
    .toBe(`Try it. Comment "download" and I'll DM you the repo link and a quick-start guide.`);
});

it('requires a repo DM invitation for the short caption form', () => {
  expect(repoLinkKeyword('Comment resume for more projects.')).toBeUndefined();
  expect(repoLinkKeyword('Comment resume for the repo link in my bio.')).toBeUndefined();
  expect(repoLinkKeyword('Comment resume for the repo link by DMsomething.')).toBeUndefined();
});
