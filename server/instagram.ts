import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { z, ZodError } from 'zod';
import { instagramPostSchema, type InstagramCommentRule, type InstagramConnection, type InstagramPost } from '../shared/instagram';
import { instagramFollowCta, isFollowCta, repoLinkKeyword, repositoryCommentKeyword, withInstagramGuideCaption } from '../shared/script';
import { publishedGuideUrlSchema } from '../shared/sprint';
import type { Project } from '../shared/types';
import { InstagramApi } from './instagram-api';
import { InstagramStore } from './instagram-store';

const exportNarration = z.object({
  scenes: z.array(z.object({ narration: z.string() })),
  commentKeyword: z.string().regex(/^[a-z0-9-]{1,24}$/).optional(),
});

export class InstagramPublisher {
  private timer?: ReturnType<typeof setInterval>;
  private active?: Promise<void>;
  private abort = new AbortController();
  constructor(readonly store: InstagramStore, readonly api: InstagramApi, private artifactRoot: string,
    private wait = (signal: AbortSignal) => delay(60_000, undefined, { signal }),
    private commentReplies?: { enabled: boolean; configured?: boolean; wake(): void }) {}
  get commentRepliesEnabled() { return this.commentReplies?.enabled ?? false; }
  connection(): InstagramConnection {
    return { configured: this.api.configured, accountId: this.api.options.accountId, commentRepliesEnabled: this.commentRepliesEnabled,
      commentRepliesConfigured: this.commentReplies?.configured ?? false,
      message: this.api.configured ? 'Configured. Verify the account before scheduling.' : 'Add the Instagram account ID and Facebook Page access token in .env, then restart.' };
  }
  async verify(): Promise<InstagramConnection> {
    const account = await this.api.identity();
    await this.api.checkLimit();
    return { ...this.connection(), verified: true, username: account.username, message: 'Account verified. Instagram checks publishing permissions when a post is submitted.' };
  }
  private async file(video: string) {
    const root = await realpath(this.artifactRoot);
    const file = await realpath(path.resolve(root, video));
    const relative = path.relative(root, file);
    if (relative.startsWith('..') || path.isAbsolute(relative) || !relative.endsWith('.mp4')) throw new Error('The video must be a studio MP4 export.');
    const info = await stat(file);
    if (!info.isFile() || !info.size || info.size > 1_000_000_000) throw new Error('The MP4 is empty or exceeds the 1 GB upload limit.');
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return { file, size: info.size, hash: hash.digest('hex') };
  }
  private async exportScript(manifest: string | undefined) {
    if (!manifest) return;
    try {
      const root = await realpath(this.artifactRoot);
      const file = await realpath(path.resolve(root, manifest));
      const relative = path.relative(root, file);
      if (relative.startsWith('..') || path.isAbsolute(relative) || !relative.endsWith('.json')) throw new Error('Invalid studio export manifest.');
      const result = exportNarration.safeParse(JSON.parse(await readFile(file, 'utf8')));
      if (result.success) return result.data;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  async defaultCaption(project: Project, exportId: string) {
    const artifact = project.exports.find(e => e.id === exportId && e.mode === 'final');
    if (!artifact) throw Object.assign(new Error('Choose a finished Reel.'), { statusCode: 404 });
    const script = await this.exportScript(artifact.manifest);
    const closing = script?.scenes.at(-1)?.narration || '';
    const brief = project.creativeBrief;
    const caption = (artifact.target !== 'tiktok' && brief?.caption?.trim())
      || `${project.repository.description || project.title}\n\n${project.repository.url}`;
    const keyword = repoLinkKeyword(closing) || repoLinkKeyword(caption);
    if (keyword) return withInstagramGuideCaption(caption, keyword);
    const followCta = brief?.cta && isFollowCta(brief.cta) ? brief.cta : instagramFollowCta;
    if (closing.toLowerCase().endsWith(followCta.toLowerCase())) {
      return withInstagramGuideCaption(caption, script?.commentKeyword || project.commentKeyword || repositoryCommentKeyword(project.repository));
    }
    return caption.slice(0, 2200);
  }
  private async commentRule(project: Project, caption: string, manifest: string | undefined, guideUrl: string | undefined): Promise<InstagramCommentRule | undefined> {
    if (!this.commentRepliesEnabled) return;
    const captionKeyword = repoLinkKeyword(caption);
    const script = await this.exportScript(manifest);
    const spokenKeyword = repoLinkKeyword(script?.scenes.at(-1)?.narration || '');
    if (spokenKeyword && captionKeyword && spokenKeyword !== captionKeyword) {
      throw new Error(`The Reel asks for “${spokenKeyword}” but the caption asks for “${captionKeyword}”. Use the same keyword before posting.`);
    }
    const keyword = captionKeyword || spokenKeyword;
    if (!keyword) return;
    const guide = publishedGuideUrlSchema.max(600).safeParse(guideUrl);
    if (!guide.success) throw new Error('Add the published DevLoot quick-start guide URL before posting this Reel with automatic DMs.');
    const repoUrl = project.repository.url;
    if (!/^https:\/\/github\.com\/[\w.-]{1,100}\/[\w.-]{1,100}\/?$/.test(repoUrl)) throw new Error('The automatic DM needs a GitHub repository URL.');
    return { keyword, repoUrl, guideUrl: guide.data };
  }
  async enqueue(project: Project, input: unknown, sprintGuideUrl?: string) {
    const data = instagramPostSchema.parse(input);
    if (data.accountId !== this.api.options.accountId) throw new Error('The Instagram account changed. Verify the account again before posting.');
    const artifact = project.exports.find(e => e.id === data.exportId);
    if (!artifact || artifact.mode !== 'final') throw new Error('Choose a finished, narrated export. Silent drafts cannot be posted.');
    if (artifact.duration < 3 || artifact.duration > 900) throw new Error('Reels must be between 3 seconds and 15 minutes.');
    const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt).toISOString() : new Date().toISOString();
    if (data.scheduledAt && Date.parse(scheduledAt) < Date.now()) throw new Error('Choose a future time or publish now.');
    const commentRule = await this.commentRule(project, data.caption, artifact.manifest, data.guideUrl || sprintGuideUrl);
    const [file] = await Promise.all([this.file(artifact.video), this.api.identity()]);
    const post: InstagramPost = {
      id: randomUUID(), projectId: project.id, exportId: artifact.id, accountId: this.api.options.accountId,
      video: artifact.video, videoHash: file.hash, caption: data.caption, shareToFeed: data.shareToFeed, isAiGenerated: data.isAiGenerated,
      scheduledAt, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      status: 'queued', message: 'Queued for Instagram. Keep the studio running and this computer awake.', commentRule,
    };
    this.store.insert(post);
    void this.tick();
    return post;
  }
  cancel(id: string) {
    return this.store.transition(id, 'queued', { status: 'cancelled', message: 'Cancelled before uploading.' });
  }
  async retry(id: string) {
    const post = this.store.get(id);
    if (!['failed', 'cancelled'].includes(post.status)) throw new Error('Only failed uploads or cancelled posts can be queued again. Check uncertain posts on Instagram first.');
    if (post.accountId !== this.api.options.accountId) throw new Error('Restore the Instagram account used for this post before retrying.');
    await this.api.identity();
    const next = this.store.transition(id, post.status, { status: 'queued', scheduledAt: new Date().toISOString(), containerId: undefined, message: 'Queued again for Instagram.' });
    void this.tick();
    return next;
  }
  async reconcile(id: string) {
    const post = this.store.get(id);
    if (post.status !== 'uncertain' || !post.containerId) throw new Error('Only uncertain posts with a saved container can be checked.');
    if (post.accountId !== this.api.options.accountId) throw new Error('Restore the account used for this post before checking it.');
    await this.api.identity();
    const status = await this.api.status(post.containerId);
    if (status === 'PUBLISHED') return this.store.transition(id, 'uncertain', { status: 'published', publishedAt: post.updatedAt, message: 'Instagram confirms this Reel was published. Open the account to view it.' });
    // FINISHED/ERROR/EXPIRED are not proof a timed-out publish was never accepted.
    return this.store.transition(id, 'uncertain', { message: `Instagram reports ${status}. Publishing remains blocked to prevent a duplicate. Inspect your Instagram account; this request will not be retried automatically.` });
  }
  start() {
    this.store.recover();
    this.timer = setInterval(() => { void this.tick(); }, 15_000);
    this.timer.unref();
    void this.tick();
  }
  async stop() {
    clearInterval(this.timer);
    this.abort.abort();
    await this.active;
  }
  tick(): Promise<void> {
    if (this.active) return this.active;
    if (this.abort.signal.aborted || !this.api.configured) return Promise.resolve();
    this.active = this.drain().finally(() => { this.active = undefined; });
    return this.active;
  }
  private async drain() {
    while (!this.abort.signal.aborted) {
      const post = this.store.all().filter(p => p.status === 'queued' && Date.parse(p.scheduledAt) <= Date.now()).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
      if (!post) return;
      try { this.store.transition(post.id, 'queued', { status: 'uploading', message: 'Checking account and uploading the finished video.' }); }
      catch { continue; }
      await this.publish(post);
    }
  }
  private async publish(post: InstagramPost) {
    const signal = this.abort.signal;
    let state: InstagramPost['status'] = 'uploading';
    const update = (changes: Partial<InstagramPost>) => {
      post = this.store.transition(post.id, state, changes);
      state = post.status;
    };
    try {
      if (post.accountId !== this.api.options.accountId) throw new Error('The configured Instagram account changed. Restore the original account before retrying.');
      const file = await this.file(post.video);
      if (file.hash !== post.videoHash) throw new Error('The exported MP4 changed after scheduling. Posting stopped.');
      await this.api.identity(signal);
      await this.api.checkLimit(signal);
      const containerId = await this.api.create(post.caption, post.shareToFeed, post.isAiGenerated, signal);
      update({ containerId });
      await this.api.upload(containerId, file.file, file.size, signal);
      update({ status: 'processing', message: 'Instagram is processing the Reel.' });
      let ready = false;
      for (let attempt = 0; attempt < 5; attempt++) {
        await this.wait(signal);
        const status = await this.api.status(containerId, signal);
        if (status === 'FINISHED') { ready = true; break; }
        if (status === 'PUBLISHED') { update({ status: 'published', publishedAt: new Date().toISOString(), message: 'Instagram confirms this Reel was published.' }); return; }
        if (status === 'ERROR' || status === 'EXPIRED') throw new Error(`Instagram video processing ended with ${status}.`);
      }
      if (!ready) throw new Error('Instagram processing did not finish within five minutes. You can retry the upload.');
      signal.throwIfAborted();
      // Persist BEFORE the irreversible request, including across crashes.
      update({ status: 'publishing', message: 'Publishing the Reel to Instagram.' });
      const mediaId = await this.api.publish(containerId, signal);
      update({ status: 'published', mediaId, publishedAt: post.updatedAt, message: 'Reel published to Instagram.' });
      if (post.commentRule) this.commentReplies?.wake();
      try {
        const permalink = await this.api.permalink(mediaId, signal);
        if (permalink) update({ permalink });
      } catch { /* Publication succeeded; a link failure must never trigger a retry. */ }
    } catch (error) {
      const currentStatus = state as InstagramPost['status'];
      if (currentStatus === 'published') return;
      const uncertain = currentStatus === 'publishing';
      const message = uncertain ? 'The publish outcome is uncertain. Check Instagram status; publishing again is blocked to prevent duplicates.' : error instanceof ZodError ? 'Instagram returned an unexpected response. Check the configured API version.' : error instanceof Error ? error.message : 'Instagram upload failed.';
      update({ status: uncertain ? 'uncertain' : 'failed', message });
    }
  }
}
