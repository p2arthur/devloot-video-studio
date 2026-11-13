import type { Project } from '../shared/types';
import type { BlogResearch } from '../shared/blog';
import { github } from './github-client';

export function blogFileScore(file: string) {
  if (/(^|\/)(node_modules|vendor|locales?|translations?|examples|fixtures|__tests__)(\/|$)/i.test(file)) return 0;
  if (/(^|\/)(contributing|contribution)(\.mdx?|\.rst)?$/i.test(file)) return 100;
  if (/(^|\/)(installation|install|getting-started|quickstart|development|architecture|self-hosting|deployment|usage)\.(md|mdx)$/i.test(file)) return 90;
  if (/^(package\.json|pyproject\.toml|Cargo\.toml|go\.mod)$/i.test(file)) return 70;
  if (/(^|\/)license(\.md|\.txt)?$/i.test(file)) return 60;
  if (/^(docs|documentation)\/.*\.(md|mdx)$/i.test(file) && file.split('/').length <= 3) return 40;
  return 0;
}
export async function researchBlog(p: Project): Promise<BlogResearch> {
  const r = p.repository, now = new Date().toISOString();
  if (!/^[a-zA-Z0-9_.-]+$/.test(r.owner) || !/^[a-zA-Z0-9_.-]+$/.test(r.name) || !/^[a-f0-9]{40}$/i.test(r.commit)) throw new Error('Blog research requires a pinned GitHub commit. Import the repository again.');
  const base = `/repos/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.name)}`;
  const result: BlogResearch = { collectedAt: now, warnings: [], sources: [{ id: 'S1', title: `${r.owner}/${r.name} README`, url: `${r.url}/blob/${r.commit}/${r.readmePath}`, text: r.sections.filter(s => !s.kind || s.kind === 'readme').map(s => s.text).join('\n\n').slice(0, 18000), retrievedAt: r.importedAt, commit: r.commit }] };
  if (Date.now() - Date.parse(r.importedAt) > 30 * 86400000) result.warnings.push('The video snapshot is over 30 days old. Check current documentation before publication.');
  if (r.metadata?.archived) result.warnings.push('Repository was archived at the recorded observation time.');
  try {
    const tree = await github(`${base}/git/trees/${r.commit}?recursive=1`, true);
    if (tree.truncated) result.warnings.push('GitHub returned a partial file tree; some documentation may be missing.');
    const files = (tree.tree as { path: string; type: string; size?: number }[]).filter(f => f.type === 'blob' && f.path !== r.readmePath && (f.size || 0) < 120000 && blogFileScore(f.path) > 0).sort((a,b) => blogFileScore(b.path) - blogFileScore(a.path) || a.path.localeCompare(b.path)).slice(0,5);
    for (const f of files) {
      try {
        const data = await github(`${base}/contents/${f.path.split('/').map(encodeURIComponent).join('/')}?ref=${r.commit}`, true);
        if (data.encoding !== 'base64' || typeof data.content !== 'string') throw new Error('Unsupported document');
        const raw = Buffer.from(data.content, 'base64').toString('utf8');
        if (raw.length > 6500) result.warnings.push(`${f.path} is excerpted; check the full source for omitted details.`);
        result.sources.push({ id: `S${result.sources.length+1}`, title: f.path, url: `${r.url}/blob/${r.commit}/${f.path}`, text: raw.slice(0,6500), retrievedAt: now, commit: r.commit });
      } catch { result.warnings.push(`Could not read ${f.path}; no claims should rely on it.`); }
    }
  } catch { result.warnings.push('Additional repository documents could not be retrieved. Review research depth before publishing.'); }
  if (result.sources.length < 2) throw new Error('Not enough research for an in-depth article. Retry GitHub research or add documentation to the repository snapshot.');
  return result;
}
