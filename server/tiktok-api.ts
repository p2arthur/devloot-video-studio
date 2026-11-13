import { createReadStream } from 'node:fs';
import { z } from 'zod';
import { TikTokAuth } from './tiktok-auth';
export const videoIdSchema = z.string().regex(/^\d{10,30}$/);
const counter = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const videoSchema = z.object({ id: videoIdSchema, create_time: z.number().int().positive(), duration: z.number().nonnegative(), title: z.string(), share_url: z.string().optional(), view_count: counter, like_count: counter, comment_count: counter, share_count: counter });
export type TikTokVideoData = z.infer<typeof videoSchema>;
export function chunkPlan(size: number) {
  if (!Number.isSafeInteger(size) || size <= 0 || size > 4_000_000_000) throw new Error('Choose an MP4 between 1 byte and 4 GB.');
  const chunkSize = Math.min(size, 10_000_000);
  const count = Math.max(1, Math.floor(size / chunkSize));
  return { source: 'FILE_UPLOAD', video_size: size, chunk_size: chunkSize, total_chunk_count: count };
}
export function uploadUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !(url.hostname === 'open-upload.tiktokapis.com' || /^upload\.[a-z0-9-]+\.tiktokapis\.com$/.test(url.hostname)) || url.username || url.password || url.port || url.hash) throw new Error('TikTok returned an unexpected upload host.');
  return url.href;
}
export function tiktokLink(value?: string) {
  if (!value) return undefined;
  try { const url = new URL(value); if (url.protocol === 'https:' && ['www.tiktok.com', 'tiktok.com'].includes(url.hostname) && !url.username && !url.password) return url.href; } catch { /* invalid provider URL */ }
}
export class TikTokApi {
  constructor(readonly auth: TikTokAuth, private request: typeof fetch = fetch) {}
  private async json(endpoint: string, payload?: unknown, signal?: AbortSignal): Promise<any> {
    const token = await this.auth.token();
    try {
      const response = await this.request(`https://open.tiktokapis.com/v2/${endpoint}`, {
        method: payload === undefined ? 'GET' : 'POST', redirect: 'error',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' }, body: payload === undefined ? undefined : JSON.stringify(payload),
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000),
      });
      const body = JSON.parse(await response.text(), (_key: string, value: unknown, context?: { source?: string }) => {
        // TikTok documents post IDs as int64; preserve their exact digits before JS rounds them.
        if (typeof value === 'number' && !Number.isSafeInteger(value) && context?.source && /^\d{10,30}$/.test(context.source)) return context.source;
        return value;
      });
      if (!response.ok || body?.error?.code !== 'ok') throw new Error(`TikTok API request failed (HTTP ${response.status}). Check authorization scopes, token expiry, and upload limits.`);
      return body.data;
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('TikTok API request failed')) throw e;
      throw new Error('TikTok request interrupted or returned an unreadable response.');
    }
  }
  async identity(signal?: AbortSignal) {
    const data = await this.json('user/info/?fields=open_id,display_name', undefined, signal);
    const user = z.object({ open_id: z.string(), display_name: z.string() }).parse(data?.user);
    if (user.open_id !== this.auth.options.openId) throw new Error('TikTok token belongs to a different account. Check TIKTOK_OPEN_ID.');
    return user;
  }
  async init(size: number, signal?: AbortSignal) {
    const data = await this.json('post/publish/inbox/video/init/', { source_info: chunkPlan(size) }, signal);
    return z.object({ publish_id: z.string().min(1).max(300), upload_url: z.string().url() }).parse(data);
  }
  async upload(url: string, file: string, size: number, signal?: AbortSignal) {
    const target = uploadUrl(url); // Signed URL is kept only in memory, never in posting records.
    const plan = chunkPlan(size);
    for (let i = 0; i < plan.total_chunk_count; i++) {
      const start = i * plan.chunk_size;
      const end = i === plan.total_chunk_count - 1 ? size - 1 : start + plan.chunk_size - 1;
      const stream = createReadStream(file, { start, end });
      try {
        const response = await this.request(target, {
          method: 'PUT', redirect: 'error', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}` },
          body: stream as unknown as BodyInit, duplex: 'half',
          signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(180_000)]) : AbortSignal.timeout(180_000),
        } as RequestInit);
        await response.body?.cancel();
        if (response.status !== (i === plan.total_chunk_count - 1 ? 201 : 206)) throw new Error('Upload not acknowledged');
      } catch { throw new Error('TikTok upload outcome is uncertain. Check its status before uploading again.'); }
      finally { stream.destroy(); }
    }
  }
  async status(publishId: string, signal?: AbortSignal) {
    const data = await this.json('post/publish/status/fetch/', { publish_id: publishId }, signal);
    return z.object({ status: z.enum(['PROCESSING_UPLOAD', 'PROCESSING_DOWNLOAD', 'SEND_TO_USER_INBOX', 'PUBLISH_COMPLETE', 'FAILED']), publicaly_available_post_id: z.array(z.preprocess(value => typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value, videoIdSchema)).optional() }).parse(data);
  }
  async videos(ids: string[], signal?: AbortSignal): Promise<TikTokVideoData[]> {
    z.array(videoIdSchema).min(1).max(20).parse(ids);
    const data = await this.json('video/query/?fields=id,create_time,duration,title,share_url,view_count,like_count,comment_count,share_count', { filters: { video_ids: ids } }, signal);
    const videos = z.array(videoSchema).parse(data?.videos);
    if (videos.some(v => !ids.includes(v.id))) throw new Error('TikTok returned a video outside the requested set.');
    return videos;
  }
}
