import { createReadStream } from 'node:fs';
import { z } from 'zod';

export interface InstagramOptions { accountId: string; token: string; version: string; login?: 'unified'; }
const idSchema = z.string().regex(/^\d+$/);
const commentSchema = z.object({
  id: idSchema, text: z.string(), timestamp: z.string(),
  from: z.object({ id: z.string().optional(), username: z.string().optional() }).nullish(),
  username: z.string().nullish(),
});
export type InstagramComment = z.infer<typeof commentSchema>;
const reelSchema = z.object({ id: idSchema, caption: z.string().default(''), timestamp: z.string(), permalink: z.string(), media_product_type: z.literal('REELS') });

function nextCursor(page: any) {
  if (!page?.paging?.next) return undefined;
  // The paging URL can include the access token. Only reuse the opaque cursor.
  const cursor: unknown = page.paging.cursors?.after;
  if (typeof cursor !== 'string' || !cursor) throw new Error('Instagram returned a page without a continuation cursor.');
  return cursor;
}

export class InstagramApiError extends Error {
  constructor(readonly status: number, readonly graphCode?: number) {
    super(`Instagram rejected the request (HTTP ${status}${graphCode === undefined ? '' : `, code ${graphCode}`}). Check token permissions, expiry, account setup, and API limits.`);
  }
  get retryableRejection() {
    return this.status < 500 && this.graphCode !== undefined && [4, 10, 17, 32, 190, 200, 613].includes(this.graphCode);
  }
}

// Never propagate provider bodies or fetch errors: they may contain access tokens.
export class InstagramApi {
  constructor(readonly options: InstagramOptions, private request: typeof fetch = fetch) {}
  get configured() { return !!this.options.accountId && !!this.options.token; }
  private validate() {
    if (!this.configured) {
      const tokenKey = this.options.login === 'unified' ? 'INSTAGRAM_SYSTEM_USER_ACCESS_TOKEN' : 'INSTAGRAM_PAGE_ACCESS_TOKEN';
      throw new Error(`Set INSTAGRAM_ACCOUNT_ID and ${tokenKey} in .env, then restart.`);
    }
    if (!/^v\d+\.0$/.test(this.options.version) || !/^\d+$/.test(this.options.accountId)) throw new Error('Check the Instagram account ID and API version in .env.');
  }
  private async json(url: string, init: RequestInit, signal?: AbortSignal, timeout = 30_000): Promise<any> {
    this.validate();
    let response: Response;
    try {
      response = await this.request(url, { ...init, redirect: 'error', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout) });
    } catch { throw new Error('Instagram request interrupted or timed out.'); }
    let body: any;
    try { body = await response.json(); } catch { throw new Error('Instagram returned an unreadable response.'); }
    if (!response.ok || body?.error) {
      throw new InstagramApiError(response.status, Number.isInteger(body?.error?.code) ? body.error.code : undefined);
    }
    return body;
  }
  private graph(endpoint: string, params?: Record<string, string>, signal?: AbortSignal) {
    return this.json(`https://graph.facebook.com/${this.options.version}/${endpoint}`, {
      method: params ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${this.options.token}` },
      body: params ? new URLSearchParams(params) : undefined,
    }, signal);
  }
  async identity(signal?: AbortSignal) {
    if (this.options.login === 'unified') {
      const profile = await this.graph(`${this.options.accountId}?fields=id,username`, undefined, signal);
      if (profile?.id !== this.options.accountId || typeof profile.username !== 'string') {
        throw new Error('The Unified Login token does not match INSTAGRAM_ACCOUNT_ID.');
      }
      return { id: this.options.accountId, username: profile.username as string };
    }
    const body = await this.graph('me?fields=id,instagram_business_account{id,username}', undefined, signal);
    const account = body?.instagram_business_account;
    if (account?.id !== this.options.accountId || typeof account.username !== 'string') throw new Error('The Page token does not link to INSTAGRAM_ACCOUNT_ID. Check the connected Instagram professional account.');
    return { id: account.id as string, username: account.username as string };
  }
  async checkLimit(signal?: AbortSignal) {
    const body = await this.graph(`${this.options.accountId}/content_publishing_limit?fields=config,quota_usage`, undefined, signal);
    const limit = z.object({ quota_usage: z.number(), config: z.object({ quota_total: z.number() }) }).parse(body?.data?.[0]);
    if (limit.quota_usage >= limit.config.quota_total) throw new Error('Instagram publishing quota is exhausted. Retry later.');
  }
  async create(caption: string, shareToFeed: boolean, isAiGenerated: boolean, signal?: AbortSignal) {
    const body = await this.graph(`${this.options.accountId}/media`, { media_type: 'REELS', upload_type: 'resumable', caption, share_to_feed: String(shareToFeed), is_ai_generated: String(isAiGenerated) }, signal);
    return idSchema.parse(body?.id);
  }
  async upload(containerId: string, file: string, size: number, signal?: AbortSignal) {
    idSchema.parse(containerId);
    const stream = createReadStream(file);
    try {
      const body = await this.json(`https://rupload.facebook.com/ig-api-upload/${this.options.version}/${containerId}`, {
        method: 'POST', headers: { Authorization: `OAuth ${this.options.token}`, offset: '0', file_size: String(size), 'Content-Type': 'application/octet-stream', 'Content-Length': String(size) },
        body: stream as unknown as BodyInit, duplex: 'half',
      } as RequestInit, signal, 180_000);
      if (body?.success !== true) throw new Error('Instagram did not accept the video upload.');
    } finally { stream.destroy(); }
  }
  async status(containerId: string, signal?: AbortSignal): Promise<string> {
    idSchema.parse(containerId);
    const body = await this.graph(`${containerId}?fields=status_code`, undefined, signal);
    return z.enum(['IN_PROGRESS', 'FINISHED', 'PUBLISHED', 'ERROR', 'EXPIRED']).parse(body?.status_code);
  }
  async publish(containerId: string, signal?: AbortSignal): Promise<string> {
    idSchema.parse(containerId);
    const body = await this.graph(`${this.options.accountId}/media_publish`, { creation_id: containerId }, signal);
    return idSchema.parse(body?.id);
  }
  async permalink(mediaId: string, signal?: AbortSignal): Promise<string | undefined> {
    idSchema.parse(mediaId);
    const body = await this.graph(`${mediaId}?fields=permalink`, undefined, signal);
    try {
      const url = new URL(body?.permalink);
      if (url.protocol === 'https:' && ['instagram.com', 'www.instagram.com'].includes(url.hostname) && !url.username && !url.password) return url.href;
    } catch { /* a published ID still counts as success without a link */ }
  }
  async comments(mediaId: string, after?: string, signal?: AbortSignal) {
    idSchema.parse(mediaId);
    const query = new URLSearchParams({ fields: 'id,text,timestamp,from,username', limit: '50', order: 'reverse_chronological' });
    if (after) query.set('after', after);
    const page = await this.graph(`${mediaId}/comments?${query}`, undefined, signal);
    const comments = z.array(z.unknown()).parse(page?.data).flatMap(value => {
      // Meta can omit text or author metadata when the commenter is unavailable.
      const result = commentSchema.safeParse(value);
      return result.success ? [result.data] : [];
    });
    return { comments, after: nextCursor(page) };
  }
  async reels(after?: string, signal?: AbortSignal) {
    const query = new URLSearchParams({ fields: 'id,caption,timestamp,permalink,media_product_type', limit: '50' });
    if (after) query.set('after', after);
    const page = await this.graph(`${this.options.accountId}/media?${query}`, undefined, signal);
    const reels = z.array(z.unknown()).parse(page?.data).flatMap(value => {
      const result = reelSchema.safeParse(value);
      return result.success ? [result.data] : [];
    });
    return { reels, after: nextCursor(page) };
  }
  async sendPrivateReply(commentId: string, text: string, signal?: AbortSignal) {
    idSchema.parse(commentId);
    const result = await this.json(`https://graph.facebook.com/${this.options.version}/${this.options.accountId}/messages`, {
      method: 'POST', headers: { Authorization: `Bearer ${this.options.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient: { comment_id: commentId }, message: { text } }),
    }, signal);
    z.string().min(1).parse(result?.message_id);
  }
  async replyToComment(commentId: string, message: string, signal?: AbortSignal) {
    idSchema.parse(commentId);
    const result = await this.graph(`${commentId}/replies`, { message }, signal);
    idSchema.parse(result?.id);
  }
}
