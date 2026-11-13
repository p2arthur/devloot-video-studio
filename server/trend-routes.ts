import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { TrendCollector } from './trends';
import type { TrendSnapshot, TrendsResponse } from '../shared/trends';

const pauseInput = z.object({ paused: z.boolean() });
const updateInput = z.object({ saved: z.boolean().optional(), dismissed: z.boolean().optional() }).strict();
const repoId = z.coerce.number().int().positive();

export interface TrendBackend {
  history?(id: number, window: '24h' | '7d'): { repositoryId: number; window: '24h' | '7d'; points: TrendSnapshot[] } | Promise<{ repositoryId: number; window: '24h' | '7d'; points: TrendSnapshot[] }>;
  response(): TrendsResponse | Promise<TrendsResponse>;
  scan(): void | Promise<void>;
  pause(paused: boolean): Promise<TrendsResponse['collector']>;
  update(id: number, change: z.infer<typeof updateInput>): void | Promise<void>;
}

export function localTrendBackend(collector: TrendCollector): TrendBackend {
  return {
    history: (id, window) => {
      const repo = collector.store.get(id);
      if (!repo || repo.dismissed) throw Object.assign(new Error('Repository not found'), { statusCode: 404 });
      const now = Date.now();
      return { repositoryId: id, window, points: collector.store.chartHistory(id, now, window) };
    },
    response: () => collector.response(),
    scan: () => { void collector.scan(true); },
    pause: async paused => { await collector.pause(paused); return collector.response().collector; },
    update: (id, change) => {
      const repo = collector.store.get(id);
      if (!repo) throw Object.assign(new Error('Repository not found'), { statusCode: 404 });
      collector.store.put({ ...repo, ...change });
    },
  };
}

export function trendRoutes(app: FastifyInstance, backend: TrendBackend, projects?: () => Map<string, string>) {
  function parse<T>(schema: z.ZodType<T>, value: unknown): T {
    const result = schema.safeParse(value);
    if (!result.success) throw Object.assign(new Error(result.error.issues.map(i => i.message).join('; ')), { statusCode: 400 });
    return result.data;
  }
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.get('/api/trends', async () => {
    const response = await backend.response();
    if (!projects) return response;
    const imported = projects();
    return { ...response, items: response.items.map(item => ({ ...item, projectId: imported.get(item.fullName.toLowerCase()) ?? null })) };
  });
  // Register only for a backend that actually serves history; the remote studio has no consumer.
  if (backend.history) app.get<{ Params: { id: string }; Querystring: { window?: string } }>('/api/trends/:id/history', async request => {
    const id = parse(z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)), request.params.id);
    const { window } = parse(z.object({ window: z.enum(['24h', '7d']) }).strict(), request.query);
    return backend.history!(id, window);
  });
  app.post('/api/trends/scan', async (_request, reply) => {
    await backend.scan();
    return reply.code(202).send({ accepted: true });
  });
  app.put('/api/trends/collector', async request => backend.pause(parse(pauseInput, request.body).paused));
  app.patch<{ Params: { id: string } }>('/api/trends/:id', async request => {
    await backend.update(parse(repoId, request.params.id), parse(updateInput, request.body));
    return { ok: true };
  });
}
