import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Fastify from 'fastify';
import { TikTokAuth } from '../../server/tiktok-auth';
import { TikTokApi } from '../../server/tiktok-api';
import { TikTokStore } from '../../server/tiktok-store';
import { TikTokPublisher } from '../../server/tiktok';
import { tiktokRoutes } from '../../server/tiktok-routes';
import type { Project } from '../../shared/types';
import type { TikTokPost } from '../../shared/tiktok';
let dir: string, store: TikTokStore, publisher: TikTokPublisher, api: TikTokApi, project: Project;
const id = '7123456789012345678';
const input = () => ({ accountId: 'account', exportId: 'export', caption: 'Original caption', consent: true, scheduledAt: new Date(Date.now() + 3600_000).toISOString(), experiment: { pillar: 'Tools', hookType: 'question', experiment: 'opening', variant: 'A', hypothesis: 'Question increases completion', cta: 'Save for later' } });
const video = () => ({ id, title: 'Posted title', duration: 60, create_time: Math.floor(Date.now() / 1000) - 3600, share_url: 'https://www.tiktok.com/@devloot/video/' + id, view_count: 100, like_count: 10, comment_count: 2, share_count: 3 });
const recipe = (brand = '') => ({ version: 3, mode: 'final', inputHash: 'original-hash', scenes: [{ narration: 'Original hook. Original content.' }], settings: { brand, provider: 'ollama', model: 'original-model', voiceId: 'original-voice', voiceModel: 'original-speech-model' }, music: { applied: true, asset: { name: 'Original music' }, settings: { volumeDb: -18 } }, output: { duration: 60 } });
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'devloot-tiktok-'));
  await mkdir(path.join(dir, 'artifacts'));
  await writeFile(path.join(dir, 'artifacts/video.mp4'), 'synthetic-video');
  await writeFile(path.join(dir, 'artifacts/manifest.json'), JSON.stringify(recipe()));
  store = new TikTokStore(path.join(dir, 'test.sqlite'));
  const auth = new TikTokAuth({ openId: 'account', accessToken: 'secret-token', refreshToken: '', clientKey: '', clientSecret: '', directory: path.join(dir, 'private') });
  api = new TikTokApi(auth);
  vi.spyOn(api, 'identity').mockResolvedValue({ open_id: 'account', display_name: 'DevLoot' });
  vi.spyOn(api, 'init').mockResolvedValue({ publish_id: 'inbox-1', upload_url: 'https://open-upload.tiktokapis.com/video/?upload_token=signed-secret' });
  vi.spyOn(api, 'upload').mockResolvedValue();
  vi.spyOn(api, 'status').mockResolvedValue({ status: 'SEND_TO_USER_INBOX' });
  vi.spyOn(api, 'videos').mockImplementation(async ids => ids.includes(id) ? [video()] : []);
  publisher = new TikTokPublisher(store, api, path.join(dir, 'artifacts'));
  project = { id: 'project', title: 'Repository', settings: { model: 'edited-model' }, scenes: [{ narration: 'Edited text' }], exports: [{ id: 'export', mode: 'final', target: 'tiktok', video: 'video.mp4', manifest: 'manifest.json', duration: 60, inputHash: 'original-hash' }] } as Project;
});
afterEach(async () => { await publisher.stop(); store.close(); await rm(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });
async function queued() { return publisher.enqueue(project, input()); }
async function run(post: TikTokPost) { store.change(post.id, 'queued', { scheduledAt: new Date(Date.now() - 1000).toISOString() }); await publisher.tick(); return store.post(post.id); }
async function check(post: TikTokPost) { const current = store.post(post.id); store.change(post.id, current.status, { nextCheckAt: 0 }); return publisher.check(post.id); }

it('uploads the selected file once and retains original recipe settings rather than current project edits', async () => {
  const post = await queued();
  expect(post.creative).toMatchObject({ narration: 'Original hook. Original content.', scriptModel: 'original-model', voiceId: 'original-voice', music: 'Original music', duration: 60 });
  expect(api.init).not.toHaveBeenCalled();
  expect((await run(post)).status).toBe('processing');
  await publisher.tick();
  expect(api.init).toHaveBeenCalledTimes(1);
  expect((await check(post)).status).toBe('inbox');
  expect(store.post(post.id).status).not.toBe('published');
  expect(JSON.stringify(store.posts())).not.toMatch(/secret-token|signed-secret/);
});
it('maps publication to exact public IDs and collects timestamped metrics with real publication time', async () => {
  const post = await queued(); await run(post);
  vi.mocked(api.status).mockResolvedValue({ status: 'PUBLISH_COMPLETE', publicaly_available_post_id: [id] });
  expect((await check(post)).status).toBe('published');
  await publisher.syncMetrics();
  expect(store.video(id)).toMatchObject({ postId: post.id, title: 'Posted title', duration: 60 });
  expect(Date.parse(store.video(id)!.publishedAt)).toBeLessThan(Date.parse(post.createdAt));
  expect(store.snapshots()[0]).toMatchObject({ source: 'api', views: 100, likes: 10, comments: 2, shares: 3 });
  expect(publisher.report('latest', 'hook').groups[0]).toMatchObject({ engagement: 15, share: 3 });
});
it('guards concurrent duplicate submissions, unknown exports, and destination changes', async () => {
  const results = await Promise.allSettled([queued(), queued()]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  await expect(publisher.enqueue(project, { ...input(), accountId: 'other' })).rejects.toThrow('changed');
  await expect(publisher.enqueue(project, { ...input(), exportId: 'missing' })).rejects.toThrow('finished');
});
it('rejects drafts, unreviewed uploads, branded copies, missing recipes, and altered recipe hashes', async () => {
  await expect(publisher.enqueue(project, { ...input(), consent: false })).rejects.toThrow();
  project.exports[0].mode = 'draft'; await expect(queued()).rejects.toThrow('finished'); project.exports[0].mode = 'final';
  await writeFile(path.join(dir, 'artifacts/manifest.json'), JSON.stringify(recipe('DEVLOOT')));
  await expect(queued()).rejects.toThrow('Render TikTok copy');
  project.exports[0].manifest = 'missing.json'; await expect(queued()).rejects.toThrow(); project.exports[0].manifest = 'manifest.json';
  project.exports[0].inputHash = 'other'; await expect(queued()).rejects.toThrow('recipe does not match');
  expect(api.init).not.toHaveBeenCalled();
});
it('rejects traversal, symlink escapes, and changed video bytes after scheduling', async () => {
  await writeFile(path.join(dir, 'outside.mp4'), 'private');
  await symlink(path.join(dir, 'outside.mp4'), path.join(dir, 'artifacts/link.mp4'));
  project.exports[0].video = 'link.mp4'; await expect(queued()).rejects.toThrow('inside');
  project.exports[0].video = '../outside.mp4'; await expect(queued()).rejects.toThrow('inside');
  project.exports[0].video = 'video.mp4'; const post = await queued();
  await writeFile(path.join(dir, 'artifacts/video.mp4'), 'changed');
  expect((await run(post)).status).toBe('failed'); expect(api.init).not.toHaveBeenCalled();
});
it('holds uncertain initialization without an automatic retry or a second posting record', async () => {
  vi.mocked(api.init).mockRejectedValue(new Error('Timeout'));
  const post = await queued(); expect((await run(post)).status).toBe('uncertain');
  await publisher.tick();
  await expect(publisher.retry(post.id)).rejects.toThrow('confirmed failed');
  await expect(queued()).rejects.toThrow('already has');
  expect(api.init).toHaveBeenCalledTimes(1);
});
it('checks a saved publish ID after an upload interruption and permits retry only after TikTok confirms failure', async () => {
  vi.mocked(api.upload).mockRejectedValueOnce(new Error('Timeout'));
  const post = await queued(); expect((await run(post)).status).toBe('uncertain');
  expect(store.post(post.id).publishId).toBe('inbox-1');
  vi.mocked(api.status).mockResolvedValue({ status: 'FAILED' });
  expect((await check(post)).status).toBe('failed');
  await publisher.retry(post.id); await publisher.tick();
  expect(store.post(post.id).status).toBe('processing');
  expect(api.init).toHaveBeenCalledTimes(2);
});
it('never retries already-published media even if a subsequent status response says FAILED', async () => {
  const post = await queued(); await run(post);
  vi.mocked(api.status).mockResolvedValue({ status: 'FAILED', publicaly_available_post_id: [id] });
  expect((await check(post)).status).toBe('published');
  await expect(publisher.retry(post.id)).rejects.toThrow();
});
it('preserves queue on restart and treats mid-upload restart as uncertain', async () => {
  const post = await queued();
  store.insert({ ...post, id: 'second', exportId: 'second', status: 'uploading', publishId: 'inbox-2' });
  store.close(); store = new TikTokStore(path.join(dir, 'test.sqlite')); store.recover();
  expect(store.post(post.id).status).toBe('queued');
  expect(store.post('second').status).toBe('uncertain');
});
it('cancels queued uploads without remote calls and rejects stale transitions', async () => {
  const post = await queued(); publisher.cancel(post.id); await publisher.tick();
  expect(api.init).not.toHaveBeenCalled(); expect(() => publisher.cancel(post.id)).toThrow('changed');
});
it('verifies manually linked video ownership and does not invent metrics for unavailable videos', async () => {
  const post = await queued(); await run(post);
  await expect(publisher.linkVideo(post.id, '7123456789012345679')).rejects.toThrow('could not verify');
  await publisher.linkVideo(post.id, id);
  expect(store.post(post.id).status).toBe('published');
  const before = store.snapshots().length;
  vi.mocked(api.videos).mockResolvedValue([]); await publisher.syncMetrics();
  expect(store.snapshots()).toHaveLength(before);
  expect(store.sync('account').error).toContain('not returned');
});
it('validates manual observations and keeps unreported metrics absent', async () => {
  const post = await queued(); await run(post); await publisher.linkVideo(post.id, id);
  const manual = publisher.addManual(id, { observedAt: new Date().toISOString(), views: 200, avgWatchSeconds: 42, completionPct: 50, notes: 'Changed cover in TikTok' });
  expect(manual).toMatchObject({ source: 'manual', views: 200 }); expect(manual.saves).toBeUndefined();
  for (const patch of [{ completionPct: 101 }, { views: -1 }, { observedAt: '2020-01-01T00:00:00Z' }, { observedAt: new Date(Date.now() + 3600_000).toISOString() }]) expect(() => publisher.addManual(id, { observedAt: new Date().toISOString(), views: 200, notes: '', ...patch })).toThrow();
});
it('persists polling and collection cooldowns so repeated clicks do not bypass budgets', async () => {
  const post = await queued(); await run(post);
  await check(post); await publisher.check(post.id);
  expect(api.status).toHaveBeenCalledTimes(1);
  await publisher.linkVideo(post.id, id);
  await publisher.syncMetrics(); await publisher.syncMetrics();
  expect(api.videos).toHaveBeenCalledTimes(2); // one link verification, one collection
});
it('does not mistake a private publication with no public IDs for missing zero-view analytics', async () => {
  const post = await queued(); await run(post);
  vi.mocked(api.status).mockResolvedValue({ status: 'PUBLISH_COMPLETE', publicaly_available_post_id: [] });
  await check(post); await publisher.syncMetrics();
  expect(store.post(post.id).status).toBe('published'); expect(store.snapshots()).toEqual([]); expect(store.videos()).toEqual([]);
});
it('exposes redacted workflow and analytics routes with original creative data', async () => {
  const app = Fastify(); tiktokRoutes(app, publisher, () => project);
  const created = await app.inject({ method: 'POST', url: '/api/projects/project/tiktok', payload: input() });
  expect(created.statusCode).toBe(202);
  expect((await app.inject('/api/tiktok/connection')).body).not.toContain('secret-token');
  const report = await app.inject('/api/tiktok/performance?window=24h&group=hook');
  expect(report.json()).toMatchObject({ total: 0, eligible: 0 });
  const download = await app.inject('/api/tiktok/metrics/export');
  expect(download.headers['content-disposition']).toContain('attachment');
  expect(download.body).toContain('original-model'); expect(download.body).not.toContain('secret-token');
  await app.close();
});
