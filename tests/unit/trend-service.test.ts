import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Fastify from 'fastify';
import { expect, test, vi } from 'vitest';
import { createTrendService } from '../../server/trend-service';
import { remoteTrendBackend } from '../../server/trend-remote';
import { trendRoutes } from '../../server/trend-routes';

const token = 'test_token_only_012345678901234567890123456789';

test('the studio can query and curate an independently running collector with durable history', async () => {
  const data = await mkdtemp(path.join(os.tmpdir(), 'trends-test-'));
  const repo = { id: 42, full_name: 'DevLoot/Example', description: 'Public example', language: 'TypeScript', stargazers_count: 123, forks_count: 4, created_at: '2026-01-01', pushed_at: '2026-06-01', license: { spdx_id: 'MIT' }, private: false, fork: false, archived: false };
  const github = vi.fn<typeof fetch>(async url => String(url).startsWith('https://api.github.com/') ? Response.json({ items: [repo] }) : new Response(''));
  const service = createTrendService({ token, data, fetch: github });
  const studio = Fastify();
  try {
    const address = await service.app.listen({ host: '127.0.0.1', port: 0 });
    expect((await service.app.inject('/healthz')).statusCode).toBe(200);
    for (const [method, url] of [['GET', '/api/trends'], ['POST', '/api/trends/scan'], ['PUT', '/api/trends/collector'], ['PATCH', '/api/trends/42']] as const) {
      expect((await service.app.inject({ method, url, headers: { authorization: 'Bearer invalid' } })).statusCode).toBe(401);
    }
    service.collector.start();
    await vi.waitFor(() => expect(service.collector.store.state().lastRun).toBeGreaterThan(0));
    trendRoutes(studio, remoteTrendBackend(address, token), () => new Map([['devloot/example', 'studio-project']]));
    const trends = await studio.inject('/api/trends');
    expect(trends.statusCode).toBe(200);
    expect(trends.json().items).toMatchObject([{ id: 42, stars: 123, projectId: 'studio-project' }]);
    expect((await studio.inject({ method: 'PATCH', url: '/api/trends/42', payload: { saved: true, dismissed: true } })).statusCode).toBe(200);
    expect((await studio.inject({ method: 'PUT', url: '/api/trends/collector', payload: { paused: true } })).json().paused).toBe(true);
    expect((await studio.inject({ method: 'POST', url: '/api/trends/scan' })).statusCode).toBe(202);
    await service.app.close();

    const reopened = createTrendService({ token, data, fetch: github });
    try {
      const response = await reopened.app.inject({ url: '/api/trends', headers: { authorization: `Bearer ${token}` } });
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.json().items).toMatchObject([{ id: 42, saved: true, dismissed: true, projectId: null }]);
      expect(response.json().collector.paused).toBe(true);
      expect(reopened.collector.store.history(42, Date.now())).toEqual(expect.arrayContaining([expect.objectContaining({ stars: 123, forks: 4 })]));
    } finally { await reopened.app.close(); }
  } finally {
    await studio.close();
    await service.app.close();
    await rm(data, { recursive: true, force: true });
  }
});
