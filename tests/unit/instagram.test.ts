import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Fastify from 'fastify';
import { InstagramApi } from '../../server/instagram-api';
import { InstagramStore } from '../../server/instagram-store';
import { InstagramPublisher } from '../../server/instagram';
import { instagramRoutes } from '../../server/instagram-routes';
import type { Project } from '../../shared/types';
import type { InstagramPost } from '../../shared/instagram';
import { instagramFollowCta, repoLinkCta } from '../../shared/script';

let dir: string, store: InstagramStore, publisher: InstagramPublisher, api: InstagramApi;
let project: Project;
const input = () => ({ accountId: '123', exportId: 'final', caption: 'Useful repo\nhttps://github.com/example/repo', shareToFeed: true, isAiGenerated: true, scheduledAt: new Date(Date.now() + 3600_000).toISOString() });
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'devloot-instagram-'));
  await mkdir(path.join(dir, 'artifacts'));
  await writeFile(path.join(dir, 'artifacts', 'video.mp4'), 'synthetic-video');
  store = new InstagramStore(path.join(dir, 'test.sqlite'));
  api = new InstagramApi({ accountId: '123', token: 'test-secret', version: 'v27.0' });
  vi.spyOn(api, 'identity').mockResolvedValue({ id: '123', username: 'devloot' });
  vi.spyOn(api, 'checkLimit').mockResolvedValue();
  vi.spyOn(api, 'create').mockResolvedValue('456');
  vi.spyOn(api, 'upload').mockResolvedValue();
  vi.spyOn(api, 'status').mockResolvedValue('FINISHED');
  vi.spyOn(api, 'publish').mockResolvedValue('789');
  vi.spyOn(api, 'permalink').mockResolvedValue('https://www.instagram.com/reel/example/');
  publisher = new InstagramPublisher(store, api, path.join(dir, 'artifacts'), async () => {});
  project = { id: 'project', exports: [{ id: 'final', mode: 'final', video: 'video.mp4', duration: 60 }] } as Project;
});
afterEach(async () => { await publisher.stop(); store.close(); await rm(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });
async function queued() { return publisher.enqueue(project, input()); }
async function run(post: InstagramPost) {
  store.transition(post.id, 'queued', { scheduledAt: new Date(Date.now() - 1000).toISOString() });
  await publisher.tick();
  return store.get(post.id);
}

it('publishes the exact scheduled export once and retains the media ID and link', async () => {
  const post = await queued();
  expect(api.create).not.toHaveBeenCalled();
  const result = await run(post);
  expect(result).toMatchObject({ status: 'published', containerId: '456', mediaId: '789', permalink: 'https://www.instagram.com/reel/example/' });
  expect(api.create).toHaveBeenCalledWith(input().caption, true, true, expect.any(AbortSignal));
  expect(api.upload).toHaveBeenCalledWith('456', await realpath(path.join(dir, 'artifacts', 'video.mp4')), 15, expect.any(AbortSignal));
  await publisher.tick();
  expect(api.publish).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(store.all())).not.toContain('test-secret');
});
it('guards duplicate submissions even while concurrent account checks are pending', async () => {
  const results = await Promise.allSettled([queued(), queued()]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect(store.all()).toHaveLength(1);
});
it('does not post drafts, missing exports, wrong accounts, invalid dates, or oversized captions', async () => {
  for (const change of [{ exportId: 'missing' }, { accountId: '999' }, { scheduledAt: 'yesterday' }, { scheduledAt: '2020-01-01T12:00:00Z' }, { caption: 'a'.repeat(2201) }]) {
    await expect(publisher.enqueue(project, { ...input(), ...change })).rejects.toThrow();
  }
  project.exports[0].mode = 'draft';
  await expect(queued()).rejects.toThrow('Silent drafts');
  expect(store.all()).toEqual([]);
  expect(api.create).not.toHaveBeenCalled();
});
it('rejects paths and symlinks outside the artifact directory', async () => {
  await writeFile(path.join(dir, 'outside.mp4'), 'private');
  project.exports[0].video = '../outside.mp4';
  await expect(queued()).rejects.toThrow('studio MP4');
  await symlink(path.join(dir, 'outside.mp4'), path.join(dir, 'artifacts', 'link.mp4'));
  project.exports[0].video = 'link.mp4';
  await expect(queued()).rejects.toThrow('studio MP4');
});
it('stops if bytes or destination changed after scheduling', async () => {
  const post = await queued();
  await writeFile(path.join(dir, 'artifacts', 'video.mp4'), 'changed');
  expect((await run(post)).status).toBe('failed');
  expect(api.create).not.toHaveBeenCalled();
  api.options.accountId = '999';
  await expect(publisher.retry(post.id)).rejects.toThrow('Restore');
});
it('cancelled schedules never upload and only queued posts can be cancelled', async () => {
  const post = await queued();
  publisher.cancel(post.id);
  await publisher.tick();
  expect(api.upload).not.toHaveBeenCalled();
  expect(() => publisher.cancel(post.id)).toThrow('status changed');
});
it('failed uploads can be explicitly retried but never auto-retry', async () => {
  vi.mocked(api.upload).mockRejectedValueOnce(new Error('Upload failed'));
  const post = await queued();
  expect((await run(post)).status).toBe('failed');
  await publisher.tick();
  expect(api.upload).toHaveBeenCalledTimes(1);
  expect(api.publish).not.toHaveBeenCalled();
  await publisher.retry(post.id);
  await publisher.tick();
  expect(store.get(post.id).status).toBe('published');
  expect(api.publish).toHaveBeenCalledTimes(1);
});
it('does not publish videos that fail processing or exceed the polling deadline', async () => {
  vi.mocked(api.status).mockResolvedValue('IN_PROGRESS');
  expect((await run(await queued())).status).toBe('failed');
  expect(api.status).toHaveBeenCalledTimes(5);
  expect(api.publish).not.toHaveBeenCalled();
});
it('keeps publish timeouts uncertain and blocks retries and duplicate submissions', async () => {
  vi.mocked(api.publish).mockRejectedValueOnce(new Error('Timeout'));
  const post = await queued();
  expect((await run(post)).status).toBe('uncertain');
  await expect(publisher.retry(post.id)).rejects.toThrow('Only failed');
  await expect(queued()).rejects.toThrow('already has');
  expect((await publisher.reconcile(post.id)).status).toBe('uncertain');
  vi.mocked(api.status).mockResolvedValue('PUBLISHED');
  expect((await publisher.reconcile(post.id)).status).toBe('published');
  await publisher.tick();
  expect(api.publish).toHaveBeenCalledTimes(1);
});
it('persists publishing state before sending the irreversible API request', async () => {
  vi.mocked(api.publish).mockImplementation(async () => {
    expect(store.all()[0].status).toBe('publishing');
    expect(store.all()[0].containerId).toBe('456');
    return '789';
  });
  await run(await queued());
});
it('a permalink lookup failure does not turn successful publication into a retry', async () => {
  vi.mocked(api.permalink).mockRejectedValue(new Error('Link unavailable'));
  const post = await run(await queued());
  expect(post).toMatchObject({ status: 'published', mediaId: '789' });
  await expect(publisher.retry(post.id)).rejects.toThrow();
});
it('retains schedules across reopen and recovers interrupted publishes conservatively', async () => {
  const first = await queued();
  const second = { ...first, id: 'second', exportId: 'second', status: 'publishing' as const, containerId: '456' };
  store.insert(second);
  store.insert({ ...first, id: 'third', exportId: 'third', status: 'uploading' });
  store.close();
  store = new InstagramStore(path.join(dir, 'test.sqlite'));
  store.recover();
  expect(store.get(first.id).status).toBe('queued');
  expect(store.get('second').status).toBe('uncertain');
  expect(store.get('third').status).toBe('failed');
});
it('respects publishing quota and failed account verification before uploading', async () => {
  vi.mocked(api.checkLimit).mockRejectedValue(new Error('Quota exhausted'));
  expect((await run(await queued())).message).toBe('Quota exhausted');
  expect(api.create).not.toHaveBeenCalled();
  vi.mocked(api.identity).mockRejectedValue(new Error('Wrong account'));
  await expect(publisher.enqueue({ ...project, exports: [{ ...project.exports[0], id: 'second' }] }, { ...input(), exportId: 'second' })).rejects.toThrow('Wrong account');
});
it('API routes return posting records without credentials and enforce post transitions', async () => {
  const app = Fastify();
  instagramRoutes(app, publisher, () => project);
  const response = await app.inject({ method: 'POST', url: '/api/projects/project/instagram', payload: input() });
  expect(response.statusCode).toBe(202);
  const post = response.json();
  const history = await app.inject('/api/instagram/posts');
  expect(history.json()[0].id).toBe(post.id);
  expect(history.body).not.toContain('test-secret');
  expect((await app.inject('/api/instagram/connection')).body).not.toContain('test-secret');
  expect((await app.inject({ method: 'POST', url: `/api/instagram/posts/${post.id}/cancel` })).json().status).toBe('cancelled');
  await app.close();
});

it('prefills the Instagram caption from the selected export even after the script is edited', async () => {
  project.repository = { name: 'repo', description: 'Useful repo', url: 'https://github.com/example/repo' } as Project['repository'];
  project.commentKeyword = 'latest';
  const current = { ...project.exports[0], manifest: 'manifest.json' };
  const legacy = { ...current, id: 'previous', manifest: 'previous.json' };
  project.exports = [current, legacy];
  await writeFile(path.join(dir, 'artifacts', current.manifest), JSON.stringify({ commentKeyword: 'map', scenes: [{ narration: instagramFollowCta }] }));
  await writeFile(path.join(dir, 'artifacts', legacy.manifest), JSON.stringify({ scenes: [{ narration: repoLinkCta('arrow') }] }));
  const app = Fastify();
  instagramRoutes(app, publisher, () => project);
  try {
    expect((await app.inject('/api/projects/project/instagram?exportId=final')).json().caption).toContain(repoLinkCta('map'));
    expect((await app.inject('/api/projects/project/instagram?exportId=previous')).json().caption).toContain(repoLinkCta('arrow'));
    expect(api.create).not.toHaveBeenCalled();
  } finally { await app.close(); }
});

it('snapshots the selected Reel’s spoken keyword and Sprint guide before scheduling', async () => {
  const wake = vi.fn();
  const withReplies = new InstagramPublisher(store, api, path.join(dir, 'artifacts'), async () => {}, { enabled: true, wake });
  const guideUrl = 'https://devloot.xyz/blog/repo-quickstart/';
  project.repository = { url: 'https://github.com/example/repo' } as Project['repository'];
  project.exports[0].manifest = 'manifest.json';
  await writeFile(path.join(dir, 'artifacts', 'manifest.json'), JSON.stringify({ scenes: [{ narration: 'Comment “arrow” and I’ll DM you the repo link and a quick-start guide.' }] }));
  try {
    await expect(withReplies.enqueue(project, input())).rejects.toThrow('published DevLoot quick-start guide');
    await expect(withReplies.enqueue(project, { ...input(), caption: 'Comment “box” and I’ll DM you the repo link.' }, guideUrl)).rejects.toThrow('same keyword');
    const post = await withReplies.enqueue(project, input(), guideUrl);
    expect(post.commentRule).toEqual({ keyword: 'arrow', repoUrl: project.repository.url, guideUrl });
    expect(store.replyPosts('123')).toEqual([]);
    expect(wake).not.toHaveBeenCalled();
    store.transition(post.id, 'queued', { scheduledAt: new Date(Date.now() - 1000).toISOString() });
    await withReplies.tick();
    expect(store.replyPosts('123')).toMatchObject([{ mediaId: '789', commentRule: post.commentRule }]);
    expect(wake).toHaveBeenCalledTimes(1);
  } finally { await withReplies.stop(); }
});
