import { afterEach, expect, it, vi } from 'vitest';
vi.mock('../../server/config', () => ({ config: { githubToken: 'test-public-read-token' } }));
import { importRepository, refreshRepositoryFacts, narrationSource } from '../../server/repository';

afterEach(() => vi.unstubAllGlobals());
const repo = { private: false, html_url: 'https://github.com/test/tool', default_branch: 'main', description: 'Publish a blog from your notes.', stargazers_count: 12400, forks_count: 400, topics: ['blog'], language: 'TypeScript', created_at: '2020-01-01T00:00:00Z', pushed_at: '2026-11-01T00:00:00Z', archived: false, license: { spdx_id: 'MIT' } };
it('authenticates public imports and pins README separately from dated GitHub facts', async () => {
  const request = vi.fn(async (url: string, _init: RequestInit) => new Response(JSON.stringify(
    url.includes('/readme?') ? { encoding: 'base64', size: 100, path: 'README.md', content: Buffer.from('# Tool\n\nPublish a blog from your notes.').toString('base64') }
      : url.includes('/commits/') ? { sha: 'pinned-commit' } : repo,
  )));
  vi.stubGlobal('fetch', request);
  const imported = await importRepository(repo.html_url);
  expect(imported.stars).toBe(12400);
  expect(imported.metadata).toMatchObject({ forks: 400, topics: ['blog'], archived: false });
  expect(imported.commit).toBe('pinned-commit');
  expect(request.mock.calls[2][0]).toContain('ref=pinned-commit');
  expect(request.mock.calls.every(([, init]) => (init.headers as any).Authorization === 'Bearer test-public-read-token' && init.redirect === 'error')).toBe(true);
  const updated = await refreshRepositoryFacts(imported);
  expect(updated.sections.filter(s => !s.kind)).toEqual(imported.sections.filter(s => !s.kind));
  expect(updated.commit).toBe(imported.commit);
  expect(JSON.stringify(updated)).not.toContain('test-public-read-token');
});
it('does not expose private repositories just because the token can read them', async () => {
  const request = vi.fn(async () => new Response(JSON.stringify({ ...repo, private: true })));
  vi.stubGlobal('fetch', request);
  await expect(importRepository(repo.html_url)).rejects.toThrow('Only public repositories');
  expect(request).toHaveBeenCalledTimes(1);
});
it('supplies prose to the writer without code blocks or package tables', () => {
  expect(narrationSource({ id: 'test', title: 'Test', text: '', html: '<h2>Features</h2><p>Publish from your notes.</p><pre>npm install some-tool</pre><table><tr><td>dependency-version</td></tr></table><p>Browse the demo.</p>' })).toBe('Features Publish from your notes. Browse the demo.');
});
