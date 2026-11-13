import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { project, saveProject, busy } from './store';
import { importVisual, visualUploadLimit } from './visuals';

export function visualRoutes(app: FastifyInstance) {
  const editable = (id: string, revision: number, sceneId: string) => {
    const p = project(id);
    if (busy(id) || p.revision !== revision) throw Object.assign(new Error('Project changed or is rendering. Reload before changing visuals.'), { statusCode: 409 });
    if (!p.scenes.some(s => s.id === sceneId)) throw new Error('Scene not found.');
    return p;
  };
  app.put<{ Params: { id: string; sceneId: string } }>('/api/projects/:id/visuals/:sceneId', { bodyLimit: visualUploadLimit }, async request => {
    const q = z.object({ revision: z.coerce.number().int().nonnegative(), name: z.string().min(1).max(200), sourceNote: z.string().trim().min(10).max(500) }).parse(request.query);
    editable(request.params.id, q.revision, request.params.sceneId);
    if (!Buffer.isBuffer(request.body)) throw new Error('Upload a video or image file.');
    const visual = await importVisual(request.params.id, q.name, q.sourceNote, request.body);
    const p = editable(request.params.id, q.revision, request.params.sceneId);
    return saveProject({ ...p, visuals: { ...p.visuals, [request.params.sceneId]: visual } });
  });
  app.delete<{ Params: { id: string; sceneId: string } }>('/api/projects/:id/visuals/:sceneId', async request => {
    const { revision } = z.object({ revision: z.coerce.number().int().nonnegative() }).parse(request.query);
    const p = editable(request.params.id, revision, request.params.sceneId);
    const visuals = { ...p.visuals }; delete visuals[request.params.sceneId];
    return saveProject({ ...p, visuals });
  });
}
