import { randomUUID } from 'node:crypto';
import { ZodError } from 'zod';
import type { Project } from '../shared/types';
import { manualMetricsSchema, tiktokPostSchema, type TikTokPost, type TikTokConnection, type PerformanceReport } from '../shared/tiktok';
import { TikTokApi, tiktokLink, videoIdSchema, type TikTokVideoData } from './tiktok-api';
import { TikTokStore } from './tiktok-store';
import { creativeSnapshot, videoFile } from './tiktok-creative';
import { performanceReport } from './tiktok-performance';
const MINUTE = 60_000, HOUR = 60 * MINUTE;
function message(error: unknown) { return error instanceof ZodError ? 'TikTok returned unexpected data. Check API compatibility and account access.' : error instanceof Error ? error.message : 'TikTok operation failed.'; }
export class TikTokPublisher {
  private timer?: ReturnType<typeof setInterval>;
  private active?: Promise<void>;
  private syncing?: Promise<void>;
  private checking = new Set<string>();
  private abort = new AbortController();
  constructor(readonly store: TikTokStore, readonly api: TikTokApi, private artifactRoot: string) {}
  connection(): TikTokConnection {
    return { configured: this.api.auth.configured, accountId: this.api.auth.options.openId, autoRefresh: this.api.auth.autoRefresh, message: this.api.auth.configured ? 'Verify the TikTok account before uploading.' : 'Connect your TikTok account to upload videos and collect performance metrics.' };
  }
  async verify() { const user = await this.api.identity(); return { ...this.connection(), verified: true, displayName: user.display_name, message: 'Account verified. Uploaded videos must be reviewed and published in TikTok.' }; }
  async enqueue(project: Project, raw: unknown) {
    const input = tiktokPostSchema.parse(raw);
    if (input.accountId !== this.api.auth.options.openId) throw new Error('The TikTok account changed. Verify it again.');
    const artifact = project.exports.find(e => e.id === input.exportId && e.mode === 'final');
    if (!artifact) throw new Error('Choose a finished narrated export. Silent drafts cannot be uploaded.');
    const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt).toISOString() : new Date().toISOString();
    if (input.scheduledAt && Date.parse(scheduledAt) <= Date.now()) throw new Error('Choose a future upload time.');
    const [file, creative] = await Promise.all([videoFile(this.artifactRoot, artifact.video), creativeSnapshot(this.artifactRoot, artifact)]);
    if (creative.brand.trim()) throw new Error('Use Render TikTok copy in the Workbench to remove the studio branding overlay first.');
    if (creative.duration < 3 || creative.duration > 600) throw new Error('Choose a video from 3 seconds to 10 minutes. TikTok may enforce a lower account limit.');
    await this.api.identity();
    const post: TikTokPost = {
      id: randomUUID(), projectId: project.id, projectTitle: project.title, exportId: artifact.id, accountId: input.accountId,
      video: artifact.video, videoHash: file.hash, caption: input.caption, experiment: input.experiment, creative,
      scheduledAt, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), status: 'queued',
      message: 'Queued for upload. Finish publishing and set the caption and AI label in TikTok.', videoIds: [], nextCheckAt: 0, checkFailures: 0,
    };
    this.store.insert(post); this.wake(); return post;
  }
  cancel(id: string) { return this.store.change(id, 'queued', { status: 'cancelled', message: 'Cancelled before uploading.' }); }
  async retry(id: string) {
    const post = this.store.post(id);
    this.sameAccount(post);
    if (!['failed', 'cancelled'].includes(post.status)) throw new Error('Only cancelled or confirmed failed uploads can be queued again. Check uncertain uploads first.');
    await this.api.identity();
    const result = this.store.change(id, post.status, { status: 'queued', scheduledAt: new Date().toISOString(), publishId: undefined, checkFailures: 0, message: 'Queued again for upload to TikTok.' });
    this.wake(); return result;
  }
  private sameAccount(post: TikTokPost) { if (post.accountId !== this.api.auth.options.openId) throw new Error('Restore the TikTok account used for this upload.'); }
  async check(id: string) {
    const post = this.store.post(id);
    this.sameAccount(post);
    if (!post.publishId || !['processing', 'inbox', 'uncertain', 'published'].includes(post.status)) throw new Error('This upload has no TikTok status to check.');
    if (this.checking.has(id) || post.nextCheckAt > Date.now()) return post;
    this.checking.add(id);
    // Persist cooldown before network calls. It survives errors and browser clicks.
    this.store.change(id, post.status, { nextCheckAt: Date.now() + MINUTE });
    try {
      await this.api.identity(this.abort.signal);
      const result = await this.api.status(post.publishId, this.abort.signal);
      const latest = this.store.post(id);
      const ids = [...new Set([...latest.videoIds, ...(result.publicaly_available_post_id || [])])];
      const status = latest.status === 'published' || ids.length > 0 ? 'published' : result.status === 'PUBLISH_COMPLETE' ? 'published' : result.status === 'SEND_TO_USER_INBOX' ? 'inbox' : result.status === 'FAILED' ? 'failed' : 'processing';
      const text = status === 'published' ? 'TikTok confirms publication. Public video metrics are collected when available.' : status === 'inbox' ? 'Open the TikTok inbox notification to edit the caption, apply the AI label, and publish.' : status === 'failed' ? 'TikTok confirms the upload failed. You may explicitly queue it again.' : 'TikTok is processing the video. No second upload will be sent.';
      return this.store.change(id, latest.status, { status, videoIds: ids, message: text, checkFailures: 0, nextCheckAt: Date.now() + (status === 'processing' ? MINUTE : HOUR) });
    } catch (error) {
      const latest = this.store.post(id), failures = latest.checkFailures + 1;
      return this.store.change(id, latest.status, { message: `${message(error)} The saved upload will not be retried.`, checkFailures: failures, nextCheckAt: Date.now() + Math.min(6 * HOUR, MINUTE * 2 ** Math.min(failures, 9)) });
    } finally { this.checking.delete(id); }
  }
  async linkVideo(postId: string, videoId: string) {
    videoIdSchema.parse(videoId);
    const post = this.store.post(postId);
    this.sameAccount(post);
    if (!['inbox', 'processing', 'uncertain', 'published'].includes(post.status)) throw new Error('Upload the video before linking its published TikTok ID.');
    await this.api.identity();
    const [video] = await this.api.videos([videoId]);
    if (!video) throw new Error('TikTok could not verify that public video on this account.');
    const existing = this.store.video(videoId);
    if (existing && existing.postId !== post.id) throw new Error('That video is already linked to another export.');
    this.record(video, post.id);
    return this.store.change(post.id, this.store.post(post.id).status, { status: 'published', videoIds: [...new Set([...post.videoIds, videoId])], message: 'Published video linked and ownership verified by TikTok.' });
  }
  private record(data: TikTokVideoData, postId: string) {
    const now = Date.now();
    this.store.saveVideo({ id: data.id, postId, title: data.title, duration: data.duration, publishedAt: new Date(data.create_time * 1000).toISOString(), url: tiktokLink(data.share_url), lastSyncAt: now });
    this.store.snapshot({ id: randomUUID(), videoId: data.id, source: 'api', observedAt: new Date(now).toISOString(), views: data.view_count, likes: data.like_count, comments: data.comment_count, shares: data.share_count });
  }
  addManual(videoId: string, raw: unknown) {
    const video = this.store.video(videoId);
    if (!video) throw new Error('Link a published video before entering TikTok Studio metrics.');
    const input = manualMetricsSchema.parse(raw);
    const observedAt = new Date(input.observedAt).toISOString();
    if (Date.parse(observedAt) > Date.now() + MINUTE || Date.parse(observedAt) < Date.parse(video.publishedAt)) throw new Error('Observation time must be between publication and now.');
    const snapshot = { ...input, observedAt, id: randomUUID(), videoId, source: 'manual' as const };
    this.store.snapshot(snapshot); return snapshot;
  }
  syncMetrics(): Promise<void> {
    if (this.syncing) return this.syncing;
    this.syncing = this.collect().finally(() => { this.syncing = undefined; });
    return this.syncing;
  }
  private async collect() {
    const accountId = this.api.auth.options.openId;
    const state = this.store.sync(accountId), now = Date.now();
    if (!this.api.auth.configured || state.nextAt > now) return;
    const posts = this.store.posts().filter(p => p.accountId === accountId);
    const videos = this.store.videos();
    // Oldest observations first; bounded work and hourly refresh for the first 30 days.
    const candidates = posts.flatMap(post => post.videoIds.map(id => ({ id, postId: post.id, video: videos.find(v => v.id === id) })))
      .filter(v => !v.video || now - Date.parse(v.video.publishedAt) < 30 * 24 * HOUR)
      .sort((a, b) => (a.video?.lastSyncAt || 0) - (b.video?.lastSyncAt || 0)).slice(0, 100);
    if (!candidates.length) return;
    this.store.saveSync(accountId, { ...state, nextAt: now + HOUR, error: null });
    try {
      await this.api.identity(this.abort.signal);
      let missing = 0;
      for (let i = 0; i < candidates.length; i += 20) {
        const batch = candidates.slice(i, i + 20);
        const data = await this.api.videos(batch.map(v => v.id), this.abort.signal);
        missing += batch.length - data.length;
        for (const video of data) this.record(video, batch.find(v => v.id === video.id)!.postId);
      }
      this.store.saveSync(accountId, { lastAt: Date.now(), nextAt: now + HOUR, error: missing ? `${missing} video(s) were not returned. They may be private, unavailable, or awaiting moderation; previous observations were retained.` : null });
    } catch (error) { this.store.saveSync(accountId, { ...state, nextAt: now + HOUR, error: message(error) }); }
  }
  report(window: PerformanceReport['window'], groupBy: string) {
    return performanceReport(this.store.posts(), this.store.videos(), this.store.snapshots(), window, groupBy, this.store.sync(this.api.auth.options.openId));
  }
  start() { this.store.recover(); this.timer = setInterval(() => this.wake(), 30_000); this.timer.unref(); this.wake(); }
  private wake() { void this.tick().catch(() => { /* Persisted upload state is recovered conservatively after a storage failure. */ }); }
  async stop() { clearInterval(this.timer); this.abort.abort(); await Promise.allSettled([this.active, this.syncing]); }
  tick(): Promise<void> {
    if (this.active) return this.active;
    if (!this.api.auth.configured || this.abort.signal.aborted) return Promise.resolve();
    this.active = this.drain().finally(() => { this.active = undefined; }); return this.active;
  }
  private async drain() {
    for (const p of this.store.posts().filter(p => p.accountId === this.api.auth.options.openId && p.publishId && ['processing', 'inbox', 'uncertain', 'published'].includes(p.status) && p.nextCheckAt <= Date.now() && Date.now() - Date.parse(p.createdAt) < 30 * 24 * HOUR).sort((a, b) => a.nextCheckAt - b.nextCheckAt).slice(0, 5)) {
      if (this.abort.signal.aborted) return;
      await this.check(p.id);
    }
    await this.syncMetrics();
    const post = this.store.posts().filter(p => p.status === 'queued' && Date.parse(p.scheduledAt) <= Date.now()).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
    if (!post || this.abort.signal.aborted) return;
    this.store.change(post.id, 'queued', { status: 'uploading', message: 'Uploading to the TikTok inbox.' });
    let started = false;
    try {
      this.sameAccount(post);
      const file = await videoFile(this.artifactRoot, post.video);
      if (file.hash !== post.videoHash) throw new Error('The MP4 changed after scheduling. Upload stopped.');
      await this.api.identity(this.abort.signal);
      this.abort.signal.throwIfAborted();
      started = true;
      const result = await this.api.init(file.size, this.abort.signal);
      this.store.change(post.id, 'uploading', { publishId: result.publish_id });
      await this.api.upload(result.upload_url, file.file, file.size, this.abort.signal);
      this.store.change(post.id, 'uploading', { status: 'processing', nextCheckAt: Date.now() + MINUTE, message: 'Upload sent. Waiting for TikTok to deliver the inbox notification.' });
    } catch (error) {
      this.store.change(post.id, 'uploading', { status: started ? 'uncertain' : 'failed', nextCheckAt: Date.now() + MINUTE, message: started ? 'Upload outcome uncertain. Check TikTok status; a second upload is blocked.' : message(error) });
    }
  }
}
