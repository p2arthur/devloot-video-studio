import { marked } from 'marked';
import sanitize from 'sanitize-html';
import { randomUUID } from 'node:crypto';
import type { Repository, Scene, Section } from '../shared/types';
import { github } from './github-client';
import { enrichRepositoryContext } from './repository-context';
import { instagramFollowCta } from '../shared/script';

export function parseRepositoryUrl(input: string) {
  const url = new URL(input);
  const parts = url.pathname.replace(/\/$/, '').split('/').filter(Boolean);
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port || url.username || url.password || parts.length !== 2 || parts.some(p => !/^[\w.-]+$/.test(p) || p === '.' || p === '..')) {
    throw new Error('Use a public repository URL: https://github.com/owner/repository');
  }
  return { owner: parts[0], name: parts[1].replace(/\.git$/, '') };
}
export function allowedImage(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.port && !u.username && !u.password && (
      ['github.com', 'raw.githubusercontent.com', 'user-images.githubusercontent.com', 'private-user-images.githubusercontent.com', 'github.githubassets.com', 'img.shields.io', 'avatars.githubusercontent.com'].includes(u.hostname)
      || u.hostname.endsWith('.githubusercontent.com')
    );
  } catch { return false; }
}
export function readmeSections(markdown: string, baseUrl: string): Section[] {
  const groups: { title: string; raw: string }[] = [];
  let group = { title: 'Overview', raw: '' };
  for (const token of marked.lexer(markdown)) {
    if (token.type === 'heading' && token.depth <= 2 && group.raw.trim()) {
      groups.push(group); group = { title: token.text, raw: '' };
    } else if (token.type === 'heading' && !group.raw.trim()) group.title = token.text;
    group.raw += token.raw;
  }
  if (group.raw.trim()) groups.push(group);
  return groups.slice(0, 60).map((g, i) => {
    const html = sanitize(marked.parse(g.raw, { async: false }), {
      allowedTags: ['h1','h2','h3','h4','p','a','strong','em','del','ul','ol','li','pre','code','blockquote','table','thead','tbody','tr','th','td','img','br','hr','details','summary','div','span'],
      allowedAttributes: { a: ['href'], img: ['src','alt'], th: ['align'], td: ['align'] },
      allowedSchemes: ['https'],
      transformTags: {
        img: (_tag, attrs) => {
          let src = '';
          try { src = new URL(attrs.src || '', baseUrl).href; } catch { /* invalid image */ }
          const attribs: Record<string, string> = allowedImage(src) ? { src, alt: attrs.alt || '' } : { alt: attrs.alt || 'External image omitted' };
          return { tagName: 'img', attribs };
        },
      },
    });
    return { id: `section-${i}`, title: sanitize(marked.parseInline(g.title, { async: false }), { allowedTags: [], allowedAttributes: {} }), html, text: sanitize(html.replace(/<\/(p|h[1-6]|li|tr)>/g, ' '), { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim() };
  }).filter(s => s.text.length > 5 || s.html.includes('<img'));
}
function metadata(repo: any): Repository['metadata'] {
  if (!Number.isSafeInteger(repo.stargazers_count) || repo.stargazers_count < 0 || !Number.isSafeInteger(repo.forks_count) || repo.forks_count < 0) throw new Error('GitHub returned invalid repository counts.');
  return { fetchedAt: new Date().toISOString(), forks: repo.forks_count, language: repo.language || null, topics: repo.topics || [], createdAt: repo.created_at, pushedAt: repo.pushed_at || null, archived: !!repo.archived, homepage: repo.homepage || null };
}
export function narrationSource(section: Section) {
  const prose = section.html.replace(/<(pre|table)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  return sanitize(prose.replace(/<\/(p|h[1-6]|li|tr)>/g, ' '), { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();
}
export async function refreshRepositoryFacts(repository: Repository): Promise<Repository> {
  const repo = await github(`/repos/${repository.owner}/${repository.name}`);
  if (repo.private) throw new Error('Only public repositories can be used in the studio.');
  return enrichRepositoryContext({ ...repository, stars: repo.stargazers_count, metadata: metadata(repo) });
}
/** Individual exact excerpts accepted by the script provenance validator. */
export function repositoryFacts(repo: Repository) {
  const date = repo.metadata?.fetchedAt || repo.importedAt;
  const facts = [`GitHub stars: ${repo.stars}. Snapshot: ${date}.`, `License at README import: ${repo.license || 'unverified'}.`];
  if (repo.metadata) {
    const m = repo.metadata;
    facts.push(`GitHub forks: ${m.forks}. Snapshot: ${m.fetchedAt}.`, `Archived: ${m.archived}. Snapshot: ${m.fetchedAt}.`);
    if (m.language) facts.push(`Primary language: ${m.language}.`);
    if (m.topics.length) facts.push(`Topics: ${m.topics.join(', ')}.`);
    if (m.createdAt) facts.push(`Repository created: ${m.createdAt}.`);
    if (m.pushedAt) facts.push(`Last push: ${m.pushedAt}. Snapshot: ${m.fetchedAt}.`);
  }
  return facts;
}
export async function importRepository(input: string): Promise<Repository> {
  const { owner, name } = parseRepositoryUrl(input);
  const base = `/repos/${owner}/${name}`;
  const repo = await github(base);
  if (repo.private) throw new Error('Only public repositories can be imported.');
  const commit = await github(`${base}/commits/${encodeURIComponent(repo.default_branch)}`, true);
  const readme = await github(`${base}/readme?ref=${commit.sha}`, true);
  if (readme.encoding !== 'base64' || !readme.content || readme.size > 1_000_000) throw new Error('This importer supports README files up to 1 MB.');
  const markdown = Buffer.from(readme.content, 'base64').toString('utf8');
  const sections = readmeSections(markdown, `https://raw.githubusercontent.com/${owner}/${name}/${commit.sha}/${readme.path}`);
  if (!sections.length) throw new Error('No readable sections were found in this README.');
  const license = repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : null;
  return enrichRepositoryContext({
    owner, name, url: repo.html_url, description: repo.description || '', stars: repo.stargazers_count, metadata: metadata(repo),
    license, commit: commit.sha, importedAt: new Date().toISOString(), readmePath: readme.path,
    sections, warnings: [
      ...(!license ? ['GitHub did not identify a license. Check the license before describing this project as open source.'] : []),
      'Claims come from the repository documentation; the software has not been installed or independently tested.',
    ],
  });
}
/** Extract complete prose sentences; code, tables and headings are visuals, not narration. */
export function starterExcerpt(section: Section): string | null {
  const prose = section.html.replace(/<(pre|table|h[1-6])\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const paragraphs = [...prose.matchAll(/<(?:p|li)\b[^>]*>([\s\S]*?)<\/(?:p|li)>/gi)].map(match => sanitize(match[1], { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim());
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  const sentences = paragraphs.flatMap(text => [...segmenter.segment(text)].map(s => s.segment.trim())).filter(text => {
    const words = text.split(/\s+/).length;
    return words >= 5 && words <= 45 && /[.!?]["')\]]?$/.test(text) && !/https?:\/\/|&(?:lt|gt);|\b(?:npm|npx|import)\s/.test(text);
  });
  if (!sentences.length) return null;
  let result = sentences[0];
  if (result.split(/\s+/).length < 12 && sentences[1] && `${result} ${sentences[1]}`.split(/\s+/).length <= 35) result += ` ${sentences[1]}`;
  return result;
}
/** Bound local-model context while prioritizing useful material over boilerplate. */
export function scriptSources(repo: Repository) {
  const ranked = repo.sections.filter(section => !/install|quick start|getting started|docker|development|sponsor|thanks|acknowledg|credit|changelog|roadmap|contribut/i.test(section.title)).map((section, index) => ({ section, index,
    score: section.kind && section.kind !== 'readme' ? 4 : index === 0 ? 3 : /overview|feature|highlight|example|demo|why|use case|limitation|requirement|technical|stack|contribut/i.test(section.title) ? 2 : /license|contribut|acknowledg|credit|sponsor/i.test(section.title) ? 0 : 1,
  })).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 16).sort((a, b) => a.index - b.index);
  return ranked.map(({ section }) => ({ id: section.id, title: section.title, kind: section.kind || 'readme', text: (section.kind && section.kind !== 'readme' ? section.text : narrationSource(section)).slice(0, 1500) }));
}
export function starterScenes(repo: Repository, cta = instagramFollowCta): Scene[] {
  const selected = [repo.sections[0], ...repo.sections.slice(1).filter(s => starterExcerpt(s)).slice(0, 3)];
  const scenes: Scene[] = selected.map((s, i) => ({
    id: randomUUID(), title: ['The hook', 'What it does', 'How to get started', 'Why it matters'][i],
    sectionId: s.id, narration: i === 0 && repo.description ? repo.description.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim().replace(/[.!?]*$/, '.') : starterExcerpt(s) || `Explore ${repo.name} in the repository.`,
    evidence: i === 0 && repo.description ? repo.description : s.text.slice(0, 450), motion: 'scroll',
  }));
  scenes.push({ id: randomUUID(), title: 'Closing invitation', sectionId: repo.sections[0].id, narration: cta, evidence: repo.description || repo.sections[0].text.slice(0, 450), motion: 'hold' });
  return scenes;
}
