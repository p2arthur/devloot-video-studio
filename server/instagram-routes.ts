import type { FastifyInstance } from 'fastify';
import type { Project } from '../shared/types';
import { InstagramPublisher } from './instagram';
import type { InstagramCommentReplies } from './instagram-comment-replies';

export function instagramRoutes(app: FastifyInstance, publisher: InstagramPublisher, project: (id: string) => Project,
  options?: { guideUrl: (projectId: string) => string | undefined; replies: InstagramCommentReplies }) {
  app.get('/api/instagram/connection', async () => publisher.connection());
  app.post('/api/instagram/verify', async () => publisher.verify());
  app.get('/api/instagram/posts', async () => publisher.store.all().map(post => ({ ...post, replyProgress: options?.replies.progress(post) })));
  app.get('/api/instagram/linked-replies', async () => options?.replies.linkedProgress() || []);
  app.get<{ Params: { id: string }; Querystring: { exportId?: string } }>('/api/projects/:id/instagram', async request => {
    const { id } = request.params;
    const { exportId } = request.query;
    return { guideUrl: options?.guideUrl(id), caption: exportId ? await publisher.defaultCaption(project(id), exportId) : undefined };
  });
  app.post<{ Params: { id: string } }>('/api/projects/:id/instagram', async (request, reply) => {
    const id = request.params.id;
    const post = await publisher.enqueue(project(id), request.body, publisher.commentRepliesEnabled ? options?.guideUrl(id) : undefined);
    return reply.code(202).send(post);
  });
  app.post<{ Params: { id: string } }>('/api/instagram/posts/:id/cancel', async request => publisher.cancel(request.params.id));
  app.post<{ Params: { id: string } }>('/api/instagram/posts/:id/retry', async request => publisher.retry(request.params.id));
  app.post<{ Params: { id: string } }>('/api/instagram/posts/:id/check', async request => publisher.reconcile(request.params.id));
}
