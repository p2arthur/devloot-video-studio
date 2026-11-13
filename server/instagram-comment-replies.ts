import type { InstagramCommentRule, InstagramLinkedReply, InstagramPost, InstagramReplyProgress } from '../shared/instagram';
import { repoLinkKeyword } from '../shared/script';
import { publishedGuideUrlSchema, type SprintEpisode } from '../shared/sprint';
import { InstagramApi, InstagramApiError } from './instagram-api';
import { InstagramStore } from './instagram-store';

const minute = 60_000;
const day = 24 * 60 * minute;
const publicReply = 'I sent you the repo link and quick-start guide.';
type ReplyTarget = { accountId: string; mediaId: string; publishedAt: string; rule: InstagramCommentRule };
type LinkedReel = Awaited<ReturnType<InstagramApi['reels']>>['reels'][number];

function shortcode(permalink: string) {
  return /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?reel\/([\w-]+)\/?(?:\?.*)?$/.exec(permalink)?.[1];
}

export class InstagramCommentReplies {
  private timer?: ReturnType<typeof setInterval>;
  private active?: Promise<void>;
  private abort = new AbortController();
  private scans = new Map<string, { attempted: number; completed?: number; error?: string }>();
  private linkedReels = new Map<string, LinkedReel>();
  private linkedTargets: { target: ReplyTarget; permalink: string }[] = [];
  private discovery = { key: '', attempted: 0 };

  constructor(private store: InstagramStore, private api: InstagramApi, readonly enabled: boolean,
    private episodes: () => SprintEpisode[] = () => []) {}

  get configured() { return this.api.configured; }

  start() {
    if (!this.enabled) return;
    this.timer = setInterval(() => this.wake(), minute);
    this.timer.unref();
    this.wake();
  }

  async stop() {
    clearInterval(this.timer);
    this.abort.abort();
    await this.active;
  }

  wake() {
    void this.tick().catch(error => console.error('Instagram comment reply worker:', error instanceof Error ? error.message : 'Unknown error'));
  }

  tick(): Promise<void> {
    if (this.active) return this.active;
    if (!this.enabled || !this.api.configured || this.abort.signal.aborted) return Promise.resolve();
    this.active = this.poll().finally(() => { this.active = undefined; });
    return this.active;
  }

  progress(post: InstagramPost): InstagramReplyProgress | undefined {
    if (!post.commentRule) return;
    const counts = post.mediaId ? this.store.replyCounts(post.accountId, post.mediaId) : { sent: 0, confirmed: 0, review: 0 };
    let message = 'Replies start after publication.';
    if (!this.enabled) message = 'Automatic replies are paused in studio settings.';
    else if (post.accountId !== this.api.options.accountId) message = 'Restore the original Instagram account to resume replies.';
    else if (post.status === 'cancelled' || post.status === 'failed') message = 'Replies are inactive for this Reel.';
    else if (post.status === 'published') message = post.mediaId ? this.scans.get(post.mediaId)?.error || 'Watching for matching comments.' : 'Add the published Reel URL to its Instagram Sprint episode to recover replies.';
    return { ...counts, message };
  }

  linkedProgress(): InstagramLinkedReply[] {
    return this.linkedTargets.map(({ target, permalink }) => ({ permalink, keyword: target.rule.keyword, progress: {
      ...this.store.replyCounts(target.accountId, target.mediaId),
      message: this.scans.get(target.mediaId)?.error || 'Watching for matching comments.',
    } }));
  }

  private async poll() {
    const signal = this.abort.signal;
    const { accountId } = this.api.options;
    const now = Date.now();
    const targets = new Map(this.store.replyPosts(accountId).map(post => [post.mediaId!, {
      accountId, mediaId: post.mediaId!, publishedAt: post.publishedAt || post.updatedAt, rule: post.commentRule!,
    }]));
    const links = new Map<string, { guideUrl: string; repoUrl: string }>();
    const duplicateLinks = new Set<string>();
    for (const episode of this.episodes()) {
      const code = shortcode(episode.publishedUrl);
      const guide = publishedGuideUrlSchema.max(600).safeParse(episode.guideUrl);
      if (!code || !guide.success || !/^[\w.-]{1,100}\/[\w.-]{1,100}$/.test(episode.repo)) continue;
      if (links.has(code)) duplicateLinks.add(code);
      links.set(code, { guideUrl: guide.data, repoUrl: `https://github.com/${episode.repo}` });
    }
    for (const code of duplicateLinks) links.delete(code);
    const unknown = [...links.keys()].filter(code => !this.linkedReels.has(code));
    const key = `${accountId}/${unknown.sort().join(',')}`;
    const discover = unknown.length > 0 && (this.discovery.key !== key || now - this.discovery.attempted >= 15 * minute);
    const addLinkedTargets = () => {
      const linked: typeof this.linkedTargets = [];
      for (const [code, urls] of links) {
        const reel = this.linkedReels.get(code);
        const keyword = reel && repoLinkKeyword(reel.caption);
        if (!reel || !keyword) continue;
        const target = { accountId, mediaId: reel.id, publishedAt: reel.timestamp, rule: { ...urls, keyword } };
        linked.push({ target, permalink: `https://www.instagram.com/reel/${code}/` });
      }
      // Studio-published Reels already appear in posting history.
      this.linkedTargets = linked.filter(({ target }) => !targets.has(target.mediaId));
      for (const { target } of this.linkedTargets) targets.set(target.mediaId, target);
    };
    const due = (target: ReplyTarget) => {
      const interval = now - Date.parse(target.publishedAt) < day ? minute : 15 * minute;
      return now - (this.scans.get(target.mediaId)?.attempted ?? 0) >= interval;
    };
    if (!discover) addLinkedTargets();
    if (!discover && ![...targets.values()].some(due)) return;
    let username: string;
    try { username = (await this.api.identity(signal)).username.toLowerCase(); }
    catch {
      for (const { mediaId } of targets.values()) this.scans.set(mediaId, { ...this.scans.get(mediaId), attempted: now, error: 'Could not verify the Instagram account. Check the Page token and permissions.' });
      return;
    }
    if (discover) {
      this.discovery = { key, attempted: now };
      try { await this.discoverReels(new Set(unknown), signal); }
      catch { console.error('Instagram comment reply worker: could not look up linked Reels.'); }
      addLinkedTargets();
    }
    for (const target of targets.values()) {
      if (signal.aborted) return;
      if (!due(target)) continue;
      const { mediaId } = target;
      const completed = this.scans.get(mediaId)?.completed;
      try {
        await this.scan(target, username, completed, signal);
        this.scans.set(mediaId, { attempted: now, completed: now });
      } catch (error) {
        const detail = error instanceof InstagramApiError ? ` (Meta code ${error.graphCode ?? error.status})` : '';
        this.scans.set(mediaId, { attempted: now, completed, error: `Could not complete the comment check${detail}. Check the Page token, permissions, and reply counts.` });
      }
    }
  }

  private async discoverReels(unknown: Set<string>, signal: AbortSignal) {
    let after: string | undefined;
    const cursors = new Set<string>();
    do {
      const page = await this.api.reels(after, signal);
      for (const reel of page.reels) {
        const code = shortcode(reel.permalink);
        if (code && unknown.delete(code)) this.linkedReels.set(code, reel);
      }
      after = page.after;
      if (after && cursors.has(after)) throw new Error('Instagram repeated a Reel cursor.');
      if (after) cursors.add(after);
    } while (after && unknown.size && !signal.aborted);
  }

  private async scan(target: ReplyTarget, username: string, completed: number | undefined, signal: AbortSignal) {
    const { accountId, mediaId, rule, publishedAt } = target;
    const cutoff = Math.max(Date.now() - 7 * day, Date.parse(publishedAt) - 1000, (completed ?? 0) - 5 * minute);
    const message = `Here’s the repo and quick-start guide.\n\n${rule.repoUrl}\n${rule.guideUrl}`;
    for (const id of this.store.pendingPublicReplies(accountId, mediaId)) await this.confirmPublicly(accountId, id, signal);
    let after: string | undefined;
    const cursors = new Set<string>();
    do {
      const page = await this.api.comments(mediaId, after, signal);
      for (const comment of page.comments) {
        const timestamp = Date.parse(comment.timestamp);
        const author = comment.from?.username || comment.username;
        if (!(timestamp >= cutoff) || !author || author.toLowerCase() === username || comment.from?.id === accountId) continue;
        if (!comment.text.toLowerCase().match(/[\p{L}\p{N}_-]+/gu)?.includes(rule.keyword)) continue;
        signal.throwIfAborted();
        if (!this.store.claimReply(accountId, mediaId, comment.id)) continue;
        try { await this.api.sendPrivateReply(comment.id, message, signal); }
        catch (error) {
          if (error instanceof InstagramApiError && error.retryableRejection) this.store.releaseReply(accountId, comment.id);
          throw error;
        }
        this.store.advanceReply(accountId, comment.id, 'sending_dm', 'dm_sent');
        await this.confirmPublicly(accountId, comment.id, signal);
      }
      // The edge is requested newest first. Once this page reaches the cutoff, older pages are ineligible.
      if (page.comments.some(comment => Date.parse(comment.timestamp) < cutoff)) return;
      after = page.after;
      if (after && cursors.has(after)) throw new Error('Instagram repeated a comment cursor.');
      if (after) cursors.add(after);
    } while (after && !signal.aborted);
  }

  private async confirmPublicly(accountId: string, id: string, signal: AbortSignal) {
    signal.throwIfAborted();
    if (!this.store.advanceReply(accountId, id, 'dm_sent', 'sending_public')) return;
    try { await this.api.replyToComment(id, publicReply, signal); }
    catch (error) {
      if (error instanceof InstagramApiError && error.retryableRejection) this.store.advanceReply(accountId, id, 'sending_public', 'dm_sent');
      throw error;
    }
    this.store.advanceReply(accountId, id, 'sending_public', 'complete');
  }
}
