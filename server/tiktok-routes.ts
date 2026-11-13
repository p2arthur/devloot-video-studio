import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Project } from '../shared/types';
import { TikTokPublisher } from './tiktok';
import { videoIdSchema } from './tiktok-api';
export function tiktokRoutes(app: FastifyInstance, publisher: TikTokPublisher, project: (id: string) => Project) {
  app.get('/api/tiktok/connection', async () => publisher.connection());
  app.post('/api/tiktok/verify', async () => publisher.verify());
  app.get('/api/tiktok/posts', async () => publisher.store.posts());
  app.post<{ Params: { id: string } }>('/api/projects/:id/tiktok', async (req, reply) => reply.code(202).send(await publisher.enqueue(project(req.params.id), req.body)));
  app.post<{ Params: { id: string } }>('/api/tiktok/posts/:id/cancel', async req => publisher.cancel(req.params.id));
  app.post<{ Params: { id: string } }>('/api/tiktok/posts/:id/retry', async req => publisher.retry(req.params.id));
  app.post<{ Params: { id: string } }>('/api/tiktok/posts/:id/check', async req => publisher.check(req.params.id));
  app.post<{ Params: { id: string } }>('/api/tiktok/posts/:id/link', async req => {
    const { videoId } = z.object({ videoId: videoIdSchema, confirmed: z.literal(true) }).strict().parse(req.body);
    return publisher.linkVideo(req.params.id, videoId);
  });
  app.post('/api/tiktok/metrics/sync', async () => { await publisher.syncMetrics(); return publisher.store.sync(publisher.api.auth.options.openId); });
  app.post<{ Params: { id: string } }>('/api/tiktok/videos/:id/metrics', async req => publisher.addManual(req.params.id, req.body));
  app.get('/api/tiktok/performance', async req => {
    const query = z.object({ window: z.enum(['latest', '24h', '7d']).default('24h'), group: z.enum(['hook', 'pillar', 'duration', 'voice', 'music', 'model', 'variant']).default('hook') }).parse(req.query);
    return publisher.report(query.window, query.group);
  });
  app.get('/api/tiktok/metrics/export', async (_req, reply) => reply.header('Content-Disposition', 'attachment; filename="tiktok-performance.json"').send({ exportedAt: new Date().toISOString(), posts: publisher.store.posts(), videos: publisher.store.videos(), snapshots: publisher.store.snapshots() }));
}
