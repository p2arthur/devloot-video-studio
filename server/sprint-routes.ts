import { blogInputKey } from './blog';
import { localVoiceDefaults } from '../shared/voice';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import path from 'node:path';
import seed from './sprint-seed.json';
import sprint2InstagramSeed from './sprint-2-instagram-seed.json';
import { SprintStore } from './sprint-store';
import {
  episodeBrief, episodeUpdateSchema, instagramObservationSchema, matchesSprintPlatform, platformSprintSeed, sprintCalendar,
  sprintPlatformName, sprintPlatformSchema, type Sprint,
} from '../shared/sprint';
import { projects, project, saveProject, busy } from './store';
import { importRepository, starterScenes } from './repository';
import { config } from './config';
import { ensureDefaultMusic } from './music';
import { inputHash } from './timeline';
import type { Project } from '../shared/types';

export function sprintRoutes(app: FastifyInstance) {
  const file = path.join(config.data, 'studio.sqlite');
  const stores = {
    tiktok: new SprintStore(file, platformSprintSeed(seed as Sprint, 'tiktok')),
    instagram: new SprintStore(file, platformSprintSeed(seed as Sprint, 'instagram')),
    instagram2: new SprintStore(file, sprint2InstagramSeed as Sprint),
  };
  const preparing = new Set<string>();
  const planOf = (request: FastifyRequest) => {
    const { platform, sprint: number } = z.object({
      platform: sprintPlatformSchema.optional(), sprint: z.enum(['1', '2']).default('1'),
    }).parse(request.query);
    if (number === '2') {
      if (platform === 'tiktok') throw Object.assign(new Error('Sprint 2 is available for Instagram.'), { statusCode: 404 });
      return { platform: 'instagram' as const, number, store: stores.instagram2 };
    }
    const target = platform ?? 'tiktok';
    return { platform: target, number, store: stores[target] };
  };
  const find = (store: SprintStore, id: string) => {
    const sprint = store.get();
    const episode = sprint.episodes.find(e => e.id === id);
    if (!episode) throw Object.assign(new Error('Episode not found'), { statusCode: 404 });
    return { sprint, episode };
  };
  app.get('/api/sprint', async request => {
    const { platform, store } = planOf(request);
    const sprint = store.get();
    const all = new Map(projects().map(p => [p.id, p]));
    return { sprint, projects: Object.fromEntries(sprint.episodes.map(e => {
      const p = e.projectId ? all.get(e.projectId) : undefined;
      const current = p && inputHash(p);
      const renderHash = p && (platform === 'tiktok' && p.settings.brand
        ? inputHash({ ...p, settings: { ...p.settings, brand: '' } }) : current);
      const artifact = p?.exports.find(a => (a.target === 'tiktok') === (platform === 'tiktok') && a.mode === 'final' && a.inputHash === renderHash);
      return [e.id, { projectId: p?.id, scriptReady: !!p && !p.scriptOrigin.startsWith('README excerpts'), finalReady: !!artifact, reviewedCurrent: !!p && e.reviewFingerprint === current, video: artifact?.video, hasVisual: !!p && Object.keys(p.visuals || {}).length > 0, blogDraft: p && p.blogs?.find(b => b.inputKey === blogInputKey(p))?.preview }];
    })) };
  });
  app.get('/api/sprint/calendar.ics', async (request, reply) => {
    const { platform, number, store } = planOf(request);
    return reply.header('Content-Type', 'text/calendar; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="dev-radar-sprint-${number}-${platform}.ics"`)
      .send(sprintCalendar(store.get()));
  });
  app.get('/api/sprint/export', async (request, reply) => {
    const { platform, number, store } = planOf(request);
    return reply.header('Content-Disposition', `attachment; filename="dev-radar-sprint-${number}-${platform}.json"`).send(store.get());
  });
  app.patch<{ Params: { id: string } }>('/api/sprint/episodes/:id', async request => {
    const { platform, store } = planOf(request);
    const update = episodeUpdateSchema.parse(request.body);
    if ((update.publishedUrl && !matchesSprintPlatform(update.publishedUrl, platform)) || (update.scheduledUrl && platform !== 'tiktok')) {
      throw new Error(`Use a ${sprintPlatformName[platform]} post URL.`);
    }
    const { sprint, episode } = find(store, request.params.id);
    if (sprint.revision !== update.revision) throw Object.assign(new Error('Sprint changed. Reload before saving.'), { statusCode: 409 });
    const p = episode.projectId ? project(episode.projectId) : undefined;
    if (p && busy(p.id)) throw Object.assign(new Error('Wait for the episode job before changing its brief.'), { statusCode: 409 });
    const { revision, ...fields } = update;
    if (fields.publishedUrl !== undefined && fields.publishedUrl !== episode.publishedUrl && episode.instagramObservations?.length) {
      const reelId = (url: string) => url.match(/\/reel\/([\w-]+)/)?.[1];
      if (reelId(fields.publishedUrl) !== reelId(episode.publishedUrl)) {
        throw new Error('This episode has observations for its recorded Reel. Keep its Reel URL with those observations.');
      }
    }
    const hookChanged = fields.selectedHook !== undefined && fields.selectedHook !== episode.selectedHook;
    Object.assign(episode, fields);
    if (hookChanged) episode.review = { claims: false, opening: false, visuals: false, audio: false, captions: false };
    if (p) {
      const nextBrief = episodeBrief(episode, sprint.id);
      const changed = JSON.stringify(p.creativeBrief) !== JSON.stringify(nextBrief);
      if (changed) { p.creativeBrief = nextBrief; saveProject(p); }
      if (fields.review && !hookChanged) episode.reviewFingerprint = inputHash(p);
    }
    return store.save(sprint, revision);
  });
  app.post<{ Params: { id: string } }>('/api/sprint/episodes/:id/instagram-observations', async request => {
    const { platform, store } = planOf(request);
    const { revision, observation } = z.object({
      revision: z.number().int().nonnegative(), observation: instagramObservationSchema,
    }).strict().parse(request.body);
    const { sprint, episode } = find(store, request.params.id);
    if (platform !== 'instagram' || !episode.publishedUrl) throw new Error('Link the published Instagram Reel before recording its Insights.');
    if (sprint.revision !== revision) throw Object.assign(new Error('Sprint changed. Reload before saving.'), { statusCode: 409 });
    const observations = episode.instagramObservations ?? [];
    episode.instagramObservations = [...observations.filter(row => row.observedAt !== observation.observedAt), observation]
      .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
    return store.save(sprint, revision);
  });
  app.post<{ Params: { id: string } }>('/api/sprint/episodes/:id/prepare', async request => {
    z.object({}).strict().parse(request.body);
    const { platform, number, store } = planOf(request);
    const { sprint, episode } = find(store, request.params.id);
    if (episode.projectId) return project(episode.projectId);
    const id = `sprint-${number}-${platform}-${episode.id}`;
    if (preparing.has(id)) throw Object.assign(new Error('This episode is already being prepared.'), { statusCode: 409 });
    preparing.add(id);
    try {
      let p = projects().find(p => p.id === id);
      if (!p) {
        const repository = await importRepository(`https://github.com/${episode.repo}`);
        const current = find(store, episode.id).episode;
        p = { id, title: `${sprintPlatformName[platform]} S${number} ${String(episode.number).padStart(2,'0')} · ${episode.title}`, repository, scenes: starterScenes(repository, current.cta), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revision: 0, captures: {}, exports: [], scriptOrigin: 'README excerpts · sprint brief attached; generate and review the script', creativeBrief: episodeBrief(current, sprint.id), settings: { provider: config.ollamaModel ? 'ollama' : config.openrouterKey ? 'openrouter' : 'manual', model: config.ollamaModel || config.openrouterModel, ...localVoiceDefaults, brand: '', openingHeadline: false, accent: '#d8f36a', targetSeconds: 60, music: { enabled: true, selection: 'auto', volumeDb: -18, ducking: true } } };
        // Keep the saved voice and select a restrained soundtrack from repository context.
        await ensureDefaultMusic(p);
        p = saveProject(p);
      }
      const latest = find(store, episode.id);
      latest.episode.projectId = p.id;
      store.save(latest.sprint, latest.sprint.revision);
      return p;
    } finally { preparing.delete(id); }
  });
  app.addHook('onClose', async () => { for (const store of Object.values(stores)) store.close(); });
  return () => [...stores.instagram.get().episodes, ...stores.instagram2.get().episodes];
}
