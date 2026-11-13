import { github } from './github-client';
import type { Repository, Section } from '../shared/types';

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const avatar = (value: unknown): string | null => {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && url.hostname === 'avatars.githubusercontent.com' && !url.username && !url.password && !url.port ? url.href : null;
  } catch { return null; }
};
const validLogin = (value: unknown): value is string => typeof value === 'string' && /^[\w-]+$/.test(value);

async function contributorSnapshot(repo: Repository) {
  const accounts: NonNullable<Repository['context']>['contributors'] = { count: 0, complete: false, accounts: [] };
  const seen = new Set<string>();
  for (let page = 1; page <= 3; page++) {
    const data = await github(`/repos/${repo.owner}/${repo.name}/contributors?anon=false&per_page=100&page=${page}`, true);
    if (!Array.isArray(data)) throw new Error('Invalid contributor response');
    for (const item of data) {
      if (typeof item.login !== 'string' || !/^[\w-]+(?:\[bot\])?$/.test(item.login) || seen.has(item.login.toLowerCase())) continue;
      seen.add(item.login.toLowerCase());
      accounts.count++;
      if (accounts.accounts.length < 8) accounts.accounts.push({ login: item.login, avatar: avatar(item.avatar_url), url: `https://github.com/${encodeURIComponent(item.login)}`, contributions: Number.isSafeInteger(item.contributions) ? item.contributions : 0, type: item.type === 'Bot' ? 'Bot' : 'User' });
    }
    if (data.length < 100) { accounts.complete = true; break; }
  }
  return accounts;
}

/** Public owner profile and bounded, paginated contributor-account snapshot. */
export async function enrichRepositoryContext(repo: Repository): Promise<Repository> {
  const context: NonNullable<Repository['context']> = { fetchedAt: new Date().toISOString(), warnings: [] };
  const [profile, contributors] = await Promise.allSettled([
    github(`/users/${repo.owner}`), contributorSnapshot(repo),
  ]);
  if (profile.status === 'fulfilled' && validLogin(profile.value?.login)) {
    const data = profile.value;
    context.owner = { login: data.login, name: typeof data.name === 'string' ? data.name : null, type: data.type === 'Organization' ? 'Organization' : 'User', avatar: avatar(data.avatar_url), url: `https://github.com/${data.login}`, bio: typeof data.bio === 'string' ? data.bio.slice(0, 300) : null };
  } else context.warnings.push('Owner profile unavailable; do not invent a creator biography.');
  if (contributors.status === 'fulfilled') context.contributors = contributors.value;
  else context.warnings.push('Contributor count unavailable; do not infer it from stars, avatars, or forks.');
  const updated = contextSections({ ...repo, context });
  const retained = repo.sections.filter(s => s.kind && s.kind !== 'readme' && !updated.some(next => next.id === s.id));
  return { ...repo, context, sections: [...repo.sections.filter(s => !s.kind || s.kind === 'readme'), ...updated, ...retained] };
}

export function contextSections(repo: Repository): Section[] {
  const snapshot = repo.context?.fetchedAt || repo.metadata?.fetchedAt || repo.importedAt;
  const date = snapshot.slice(0, 10);
  const result: Section[] = [];
  const label = `<p style="color:#9da7b3;font-size:26px">GitHub snapshot · ${escape(date)}</p>`;
  const overview = `Repository: ${repo.owner}/${repo.name}. GitHub stars: ${repo.stars}. ${repo.metadata?.language ? `Primary language: ${repo.metadata.language}. ` : ''}License: ${repo.license || 'unverified'}. Snapshot: ${snapshot}.`;
  result.push({ id: 'context-repository', title: 'Repository snapshot', kind: 'repository', sourceUrl: repo.url, text: overview,
    html: `<h1>${escape(repo.name)}</h1><p>${escape(repo.description)}</p><h2>${repo.stars.toLocaleString('en-US')} stars</h2><p>${escape(repo.license || 'License unverified')}${repo.metadata?.language ? ' · ' + escape(repo.metadata.language) : ''}</p><p>${escape(repo.owner)}/${escape(repo.name)}</p>${label}` });
  const owner = repo.context?.owner;
  if (owner) {
    const text = `Repository owner: ${owner.login}${owner.name ? ` (public profile name: ${owner.name})` : ''}. Account type: ${owner.type}. ${owner.bio ? `Self-described profile bio: ${owner.bio}. ` : ''}Ownership alone does not establish original creator or sole authorship. Snapshot: ${snapshot}.`;
    result.push({ id: 'context-owner', title: 'Repository owner', kind: 'owner', sourceUrl: owner.url, text,
      html: `<p style="color:#9da7b3">REPOSITORY OWNER</p>${owner.avatar ? `<img src="${escape(owner.avatar)}" alt="${escape(owner.login)}'s public GitHub avatar" style="width:340px;height:340px;border-radius:24px"/>` : ''}<h1>${escape(owner.name || owner.login)}</h1><p>@${escape(owner.login)} · ${escape(owner.type)}</p>${owner.bio ? `<p>${escape(owner.bio)}</p>` : ''}<p style="color:#9da7b3">github.com/${escape(owner.login)}</p>${label}` });
  }
  const contributors = repo.context?.contributors;
  if (contributors) {
    const count = `${contributors.complete ? '' : 'at least '}${contributors.count}`;
    const text = `GitHub lists ${count} contributor accounts for this repository. This is GitHub's cached contributor-account list, may include bots, and is not a count of active maintainers or all anonymous contributors. ${contributors.accounts.length ? `Leading listed accounts: ${contributors.accounts.map(a => a.login + (a.type === 'Bot' ? ' (bot)' : '')).join(', ')}. ` : ''}Snapshot: ${snapshot}.`;
    result.push({ id: 'context-contributors', title: 'Contributors', kind: 'contributors', sourceUrl: `${repo.url}/graphs/contributors`, text,
      html: `<h1>${count} contributor accounts</h1><p>Listed by GitHub</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:28px">${contributors.accounts.map(a => `<div style="display:flex;align-items:center;gap:20px;padding:18px 0">${a.avatar ? `<img src="${escape(a.avatar)}" alt="${escape(a.login)}" style="width:96px;height:96px;border-radius:16px"/>` : ''}<div style="font-size:32px;overflow-wrap:anywhere">${escape(a.login)}${a.type === 'Bot' ? '<br/><small>Bot</small>' : ''}</div></div>`).join('')}</div><p style="color:#9da7b3;font-size:26px">May include bots. This is not an active-maintainer count.</p>${label}` });
  }
  return result;
}
