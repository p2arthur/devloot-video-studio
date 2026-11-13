import { afterEach, expect, it, vi } from 'vitest';
import type { Repository } from '../../shared/types';
const api = vi.hoisted(() => vi.fn());
vi.mock('../../server/github-client', () => ({ github: api }));
import { enrichRepositoryContext } from '../../server/repository-context';
const fixture = (): Repository => ({ owner: 'owner', name: 'tool', url: 'https://github.com/owner/tool', description: 'A tool', stars: 10, license: 'MIT', commit: 'abc', importedAt: '2026-11-08T00:00:00Z', readmePath: 'README.md', warnings: [], sections: [{ id: 'intro', title: 'Intro', html: '<p>A tool</p>', text: 'A tool' }] });
afterEach(() => api.mockReset());
const account = (login: string) => ({ login, contributions: 4, type: login.endsWith('[bot]') ? 'Bot' : 'User', avatar_url: 'https://avatars.githubusercontent.com/u/123?v=4' });
it('uses public owner facts without asserting creator identity, counts bot accounts, and escapes source markup', async () => {
  api.mockImplementation(async route => route.startsWith('/users/') ? { login: 'owner', name: '<script>bad()</script>', bio: '<img onerror=alert(1)>', type: 'User', avatar_url: 'https://evil.test/track.png' } : [account('owner'), account('helper'), account('dependabot[bot]')]);
  const result = await enrichRepositoryContext(fixture());
  expect(result.context?.contributors).toMatchObject({ count: 3, complete: true });
  expect(result.context?.contributors?.accounts[2].type).toBe('Bot');
  expect(result.context?.owner?.avatar).toBeNull();
  const owner = result.sections.find(s => s.kind === 'owner')!;
  expect(owner.html).not.toContain('<script>');
  expect(owner.html).not.toContain('https://evil.test');
  expect(owner.text).toContain('Ownership alone does not establish original creator');
  expect(result.sections.find(s => s.kind === 'contributors')?.html).toContain('3 contributor accounts');
});
it('bounds pagination and labels capped counts as lower bounds', async () => {
  api.mockImplementation(async route => route.startsWith('/users/') ? { login: 'owner' } : Array.from({ length: 100 }, (_, i) => account(`contributor-${route.split('page=').at(-1)}-${i}`)));
  const result = await enrichRepositoryContext(fixture());
  expect(result.context?.contributors).toMatchObject({ count: 300, complete: false });
  expect(result.sections.find(s => s.kind === 'contributors')?.text).toContain('at least 300');
  expect(api.mock.calls.filter(([route]) => route.includes('/contributors?'))).toHaveLength(3);
});
it('does not fabricate zero contributors on failure and retains older dated visual sources', async () => {
  api.mockRejectedValue(new Error('rate limit'));
  const repo = fixture();
  repo.sections.push({ id: 'context-owner', title: 'Owner', kind: 'owner', html: '<p>Old snapshot</p>', text: 'Snapshot: 2026-11-01.' });
  const result = await enrichRepositoryContext(repo);
  expect(result.context?.contributors).toBeUndefined();
  expect(result.context?.warnings).toHaveLength(2);
  expect(result.sections.find(s => s.id === 'context-owner')?.text).toBe('Snapshot: 2026-11-01.');
  expect(result.sections.some(s => s.kind === 'contributors')).toBe(false);
});
