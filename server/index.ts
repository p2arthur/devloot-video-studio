import { reviseBlog } from './blog';
import { blogArticleSchema } from '../shared/blog';
import Fastify from 'fastify';
import staticFiles from '@fastify/static';
import { createServer as createViteServer } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { z, ZodError } from 'zod';
import { artifacts, config, root } from './config';
import { projects, project, saveProject, jobs, busy } from './store';
import { importRepository, starterScenes, refreshRepositoryFacts } from './repository';
import { enqueue, enqueueMotion } from './jobs';
import { motionCatalog } from '../shared/motion-catalog';
import { defaultMotionStyle, motionLimits, motionStyles, motionWords, withMotionFollowCta } from '../shared/motion';
import { run } from './process';
import { sceneSchema, settingsSchema, type Capabilities, type Project } from '../shared/types';
import { defaultMusicSettings } from '../shared/music';
import { availableMusicTracks } from './music-library';
import { selectMusicForVideo } from './music-selection';
import { ensureDefaultMusic, importLibraryMusic, importMusic, musicUploadLimit } from './music';
import { defaultTargetSeconds, normalizeSpokenNarration } from '../shared/script';
import { TrendStore } from './trend-store';
import { TrendCollector } from './trends';
import { localTrendBackend, trendRoutes } from './trend-routes';
import { remoteTrendBackend } from './trend-remote';
import { githubApp } from './github-client';
import { InstagramApi } from './instagram-api';
import { InstagramStore } from './instagram-store';
import { InstagramPublisher } from './instagram';
import { InstagramCommentReplies } from './instagram-comment-replies';
import { instagramRoutes } from './instagram-routes';
import { TikTokAuth } from './tiktok-auth';
import { TikTokApi } from './tiktok-api';
import { TikTokStore } from './tiktok-store';
import { TikTokPublisher } from './tiktok';
import { tiktokRoutes } from './tiktok-routes';
import { TikTokOAuth, tiktokOAuthRoutes } from './tiktok-oauth';
import { sprintRoutes } from './sprint-routes';
import { visualRoutes } from './visual-routes';
import { visualUploadLimit } from './visuals';
import { localVoiceDefaults } from '../shared/voice';
import { voiceStudioStatus, voiceStudioInstalled, voiceStudioService } from './voicestudio-service';

// Apply the new defaults to old projects without replacing scripts or selected tracks.
for (const p of projects()) {
  let changed = false;
  if (!p.settings.speechProvider) {
    Object.assign(p.settings, localVoiceDefaults); changed = true;
  }
  for (const artifact of p.exports) {
    const preview = artifact.video.replace(/video\.mp4$/, 'opening-preview.mp4');
    if (!artifact.openingPreview && existsSync(path.join(artifacts, preview))) { artifact.openingPreview = preview; changed = true; }
  }
  if (config.ollamaModel && p.settings.provider === 'manual' && !p.settings.model && p.scriptOrigin.startsWith('README excerpts')) {
    p.settings.provider = 'ollama'; p.settings.model = config.ollamaModel; changed = true;
  }
  if (p.settings.targetSeconds < 55) { p.settings.targetSeconds = defaultTargetSeconds; changed = true; }
  if (!p.music && p.settings.music?.enabled !== false) {
    await ensureDefaultMusic(p); changed = true;
  }
  if (changed) saveProject(p);
}

const app = Fastify({ logger: { serializers: { req: request => ({ method: request.method, url: request.url?.split('?')[0], hostname: request.hostname, remoteAddress: request.ip }) } }, bodyLimit: 1_000_000 });
const tiktokStore = new TikTokStore(path.join(config.data, 'studio.sqlite'));
const tiktokAuth = new TikTokAuth({ openId: config.tiktokOpenId, accessToken: config.tiktokAccessToken, refreshToken: config.tiktokRefreshToken, clientKey: config.tiktokClientKey, clientSecret: config.tiktokClientSecret, directory: path.join(config.data, 'private-tiktok') });
await tiktokAuth.initialize();
const tiktok = new TikTokPublisher(tiktokStore, new TikTokApi(tiktokAuth), artifacts);
const instagramStore = new InstagramStore(path.join(config.data, 'studio.sqlite'));
const instagramApi = new InstagramApi({ accountId: config.instagramAccountId, token: config.instagramPageToken, version: config.instagramApiVersion });
const trendStore = config.trendsRemoteUrl ? null : new TrendStore(path.join(config.data, 'studio.sqlite'));
const trends = trendStore ? new TrendCollector(trendStore, { token: config.githubToken, auth: githubApp, maxRepos: config.trendsMaxRepos, enabled: config.trendsEnabled, archiveEnabled: config.trendsArchiveEnabled }) : null;
const trendBackend = trends ? localTrendBackend(trends) : remoteTrendBackend(config.trendsRemoteUrl, config.trendsApiToken);
app.addHook('onRequest', async (request, reply) => {
  const host = request.headers.host || '';
  if (![`127.0.0.1:${config.port}`, `localhost:${config.port}`].includes(host)) return reply.code(403).send({ error: 'This studio is available on localhost only.' });
  const origin = request.headers.origin;
  if (origin && origin !== `http://${host}`) return reply.code(403).send({ error: 'Cross-origin requests are not allowed.' });
});
app.setErrorHandler((error, _request, reply) => {
  const err = error as Error & { statusCode?: number };
  reply.code(error instanceof ZodError ? 400 : err.statusCode || 400).send({ error: error instanceof ZodError ? error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') : err.message });
});

app.get('/api/health', async (): Promise<Capabilities> => {
  const [ffmpeg, tags] = await Promise.all([
    run(config.ffmpeg, ['-version']).then(() => true).catch(() => false),
    fetch(`${config.ollamaUrl.replace(/\/$/, '')}/api/tags`, { signal: AbortSignal.timeout(1500) }).then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  return { voicestudio: await voiceStudioStatus(), jev: !!config.jevKey, elevenlabs: !!config.elevenKey, openrouter: !!config.openrouterKey, ollama: !!tags, ollamaModels: tags?.models?.map((m: { name: string }) => m.name) || [], ffmpeg, browser: existsSync(chromium.executablePath()), voiceId: config.voiceId, voiceModel: config.voiceModel, ollamaModel: config.ollamaModel, openrouterModel: config.openrouterModel, usdPer1k: config.usdPer1k };
});
app.get('/api/projects', async () => projects().map(p => ({ id: p.id, title: p.title, name: p.repository.name, owner: p.repository.owner, updatedAt: p.updatedAt, exports: p.exports.length })));
const instagramEpisodes = sprintRoutes(app);
const instagramReplyApi = config.instagramSystemUserToken
  ? new InstagramApi({ ...instagramApi.options, token: config.instagramSystemUserToken, login: 'unified' })
  : instagramApi;
const instagramReplies = new InstagramCommentReplies(instagramStore, instagramReplyApi, config.instagramCommentReplies, instagramEpisodes);
const instagram = new InstagramPublisher(instagramStore, instagramApi, artifacts, undefined, instagramReplies);
visualRoutes(app);
instagramRoutes(app, instagram, project, { guideUrl: id => instagramEpisodes().find(e => e.projectId === id)?.guideUrl, replies: instagramReplies });
tiktokRoutes(app, tiktok, project);
tiktokOAuthRoutes(app, new TikTokOAuth(tiktokAuth, config.port));
await app.register(async scope => trendRoutes(scope, trendBackend, () => new Map(projects().map(p => [`${p.repository.owner}/${p.repository.name}`.toLowerCase(), p.id]))));
app.get<{ Params: { id: string } }>('/api/projects/:id', async request => project(request.params.id));
app.post('/api/projects', async (request, reply) => {
  const { url } = z.object({ url: z.string().url() }).parse(request.body);
  const repository = await importRepository(url);
  const p: Project = { id: randomUUID(), title: repository.name, repository, scenes: starterScenes(repository), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revision: 0, captures: {}, exports: [], scriptOrigin: 'README excerpts · edit these into a spoken script', settings: { provider: config.ollamaModel ? 'ollama' : 'manual', model: config.ollamaModel, ...localVoiceDefaults, brand: 'DEVLOOT / OPEN SOURCE FINDS', openingHeadline: false, accent: '#d8f36a', targetSeconds: defaultTargetSeconds } };
  await ensureDefaultMusic(p);
  reply.code(201); return saveProject(p);
});
app.put<{ Params: { id: string } }>('/api/projects/:id', async request => {
  const p = project(request.params.id);
  if (busy(p.id)) throw Object.assign(new Error('Wait for this project’s job to finish before saving.'), { statusCode: 409 });
  const update = z.object({ revision: z.number(), title: z.string().trim().min(1).max(100), scenes: z.array(sceneSchema).min(1).max(10), settings: settingsSchema }).parse(request.body);
  // Older clients must not silently restore the former paid-provider default.
  if (!update.settings.speechProvider) Object.assign(update.settings, localVoiceDefaults);
  if (update.revision !== p.revision) throw Object.assign(new Error('This project changed in another window. Reload it before saving.'), { statusCode: 409 });
  if (new Set(update.scenes.map(s => s.id)).size !== update.scenes.length) throw new Error('Scene IDs must be unique.');
  if (update.scenes.some(s => !p.repository.sections.some(section => section.id === s.sectionId))) throw new Error('A scene references a missing README section.');
  update.scenes = update.scenes.map(scene => ({ ...scene, narration: normalizeSpokenNarration(scene.narration) }));
  const editedScript = JSON.stringify(update.scenes.map(s => s.narration)) !== JSON.stringify(p.scenes.map(s => s.narration));
  return saveProject({ ...p, ...update, scriptOrigin: editedScript ? 'Edited script · review claims before publishing' : p.scriptOrigin });
});
app.post<{ Params: { id: string } }>('/api/projects/:id/research', async request => {
  const { revision } = z.object({ revision: z.number().int() }).parse(request.body);
  const p = project(request.params.id);
  if (busy(p.id) || p.revision !== revision) throw Object.assign(new Error('Wait for the current job or reload the project before refreshing sources.'), { statusCode: 409 });
  const repository = await refreshRepositoryFacts(p.repository);
  const current = project(p.id);
  if (busy(p.id) || current.revision !== revision) throw Object.assign(new Error('Project changed during research. Reload before trying again.'), { statusCode: 409 });
  return saveProject({ ...current, repository });
});
app.get('/api/music-library', async () => availableMusicTracks());
app.get('/api/jobs', async () => jobs().slice(0, 100));
app.get('/api/motion/jobs', async () => jobs().filter(job => job.kind === 'motion').slice(0, 100));
app.post<{ Params: { id: string } }>('/api/motion/:id/render', async (request, reply) => {
  const candidate = motionCatalog.find(item => item.id === request.params.id);
  if (!candidate) return reply.code(404).send({ error: 'Motion reel source not found.' });
  const input = z.object({ style: z.enum(motionStyles).default(defaultMotionStyle), narrated: z.boolean(), narration: z.array(z.string().trim().min(1).max(motionLimits.beatCharacters)).length(candidate.beats.length) }).strict().parse(request.body);
  const narration = withMotionFollowCta(input.narration, candidate.ctaPosition);
  const count = motionWords(narration);
  if (count < motionLimits.minWords || count > motionLimits.maxWords || narration.some(line => motionWords([line]) < 4)) {
    return reply.code(400).send({ error: `Use ${motionLimits.minWords}–${motionLimits.maxWords} words total and at least four words per beat.` });
  }
  if (narration.some(line => line.length > motionLimits.beatCharacters)) return reply.code(400).send({ error: 'Shorten the closing beat to leave room for the follow invitation.' });
  if (!existsSync(chromium.executablePath())) return reply.code(400).send({ error: 'Install Chromium with npm run setup:browser, then try again.' });
  if (input.narrated && !voiceStudioInstalled()) return reply.code(400).send({ error: 'Install VoiceStudio from Connections or export a silent draft.' });
  reply.code(202);
  return enqueueMotion(candidate, { ...input, narration });
});
app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: visualUploadLimit }, (_request, body, done) => done(null, body));
function editableMusicProject(id: string, revision: number) {
  const p = project(id);
  if (busy(id)) throw Object.assign(new Error('Wait for this project’s job to finish before editing it.'), { statusCode: 409 });
  if (p.revision !== revision) throw Object.assign(new Error('This project changed. Reload it before editing.'), { statusCode: 409 });
  return p;
}
app.put<{ Params: { id: string } }>('/api/projects/:id/music', { bodyLimit: musicUploadLimit }, async request => {
  const { revision, name } = z.object({ revision: z.coerce.number().int().nonnegative(), name: z.string().trim().min(1).max(200) }).parse(request.query);
  editableMusicProject(request.params.id, revision);
  if (!Buffer.isBuffer(request.body)) throw new Error('Upload an audio file.');
  const music = await importMusic(request.params.id, name, request.body);
  const p = editableMusicProject(request.params.id, revision);
  return saveProject({ ...p, music, settings: { ...p.settings, music: { ...(p.settings.music || defaultMusicSettings), enabled: true, selection: 'manual' } } });
});
async function chooseProjectMusic(id: string, revision: number, trackId: string) {
  const p = editableMusicProject(id, revision);
  p.settings.music = { ...(p.settings.music || defaultMusicSettings), enabled: true, selection: trackId === 'auto' ? 'auto' : 'manual' };
  if (trackId === 'auto') await selectMusicForVideo(p);
  else p.music = await importLibraryMusic(id, trackId);
  editableMusicProject(id, revision); // A concurrent save/job must not be overwritten.
  return saveProject(p);
}
app.post<{ Params: { id: string } }>('/api/projects/:id/music/selection', async request => {
  const { revision, trackId } = z.object({ revision: z.number().int().nonnegative(), trackId: z.string().min(1).max(80) }).parse(request.body);
  return chooseProjectMusic(request.params.id, revision, trackId);
});
app.delete<{ Params: { id: string } }>('/api/projects/:id/music', async request => {
  const { revision } = z.object({ revision: z.coerce.number().int().nonnegative() }).parse(request.query);
  return chooseProjectMusic(request.params.id, revision, 'auto');
});
app.put<{ Params: { id: string } }>('/api/projects/:id/blog', async request => {
  const { revision, article } = z.object({ revision:z.number().int().nonnegative(), article:blogArticleSchema }).strict().parse(request.body);
  const p = editableMusicProject(request.params.id,revision);
  const draft=await reviseBlog(p,article);
  editableMusicProject(p.id,revision);
  p.blogs=[draft,...(p.blogs || [])];
  return saveProject(p);
});
app.post<{ Params: { id: string } }>('/api/projects/:id/jobs', async (request, reply) => {
  const { kind } = z.object({ kind: z.enum(['script', 'capture', 'voice', 'draft', 'final', 'full', 'tiktok', 'blog', 'full-blog', 'guide']) }).parse(request.body);
  const p = project(request.params.id);
  if (!p.scenes.length) throw new Error('Add a scene first.');
  if (kind === 'voice' || kind === 'full' || kind === 'full-blog') {
    if (p.settings.speechProvider === 'voicestudio') {
      if (!voiceStudioInstalled()) throw new Error('The local VoiceStudio runtime or models are missing. Check Connections.');
    } else if (!config.elevenKey) throw new Error('Set ELEVENLABS_API_KEY in .env, then restart the server.');
  }
  reply.code(202); return enqueue(p.id, kind);
});

await app.register(staticFiles, { root: artifacts, prefix: '/artifacts/', decorateReply: false, index: false, list: false });
if (process.env.NODE_ENV === 'production') {
  await app.register(staticFiles, { root: path.join(root, 'dist'), prefix: '/', index: ['index.html'] });
  app.setNotFoundHandler((request, reply) => request.url.startsWith('/api/') ? reply.code(404).send({ error: 'Not found' }) : reply.sendFile('index.html'));
} else {
  const vite = await createViteServer({ server: { middlewareMode: true, hmr: { port: config.port + 1, host: '127.0.0.1' } }, appType: 'spa' });
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/') || request.url.startsWith('/artifacts/')) return reply.code(404).send({ error: 'Not found' });
    reply.hijack();
    vite.middlewares(request.raw, reply.raw, () => { reply.raw.statusCode = 404; reply.raw.end('Not found'); });
  });
  app.addHook('onClose', async () => vite.close());
}
if (trends && trendStore) app.addHook('onClose', async () => { await trends.stop(); trendStore.close(); });
app.addHook('onClose', async () => { await Promise.all([instagram.stop(), instagramReplies.stop()]); instagramStore.close(); });
app.addHook('onClose', async () => { await tiktok.stop(); tiktokStore.close(); });
app.addHook('onClose', async () => { await voiceStudioService.stop(); });
await app.listen({ host: '127.0.0.1', port: config.port });
trends?.start();
instagram.start();
instagramReplies.start();
tiktok.start();
console.log(`\nDevLoot Video Studio → http://127.0.0.1:${config.port}\n`);
process.on('SIGINT', () => { void app.close().then(() => process.exit(0)); });
process.on('SIGTERM', () => { void app.close().then(() => process.exit(0)); });
