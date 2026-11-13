import { DatabaseSync } from 'node:sqlite';
import type { MetricSnapshot, TikTokPost, TikTokVideo, TikTokStatus } from '../shared/tiktok';
export class TikTokStore {
  private db: DatabaseSync;
  constructor(filename: string) {
    this.db = new DatabaseSync(filename);
    this.db.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS tiktok_posts (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, export_id TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL, UNIQUE(account_id,export_id));
      CREATE TABLE IF NOT EXISTS tiktok_videos (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tiktok_metrics (id TEXT PRIMARY KEY, video_id TEXT NOT NULL, observed_at TEXT NOT NULL, source TEXT NOT NULL, data TEXT NOT NULL, UNIQUE(video_id,observed_at,source));
      CREATE INDEX IF NOT EXISTS tiktok_metric_video ON tiktok_metrics(video_id,observed_at);
      CREATE TABLE IF NOT EXISTS tiktok_sync (account_id TEXT PRIMARY KEY, data TEXT NOT NULL);`);
  }
  posts(): TikTokPost[] { return this.db.prepare('SELECT data FROM tiktok_posts ORDER BY rowid DESC').all().map(r => JSON.parse(String(r.data))); }
  post(id: string): TikTokPost {
    const row = this.db.prepare('SELECT data FROM tiktok_posts WHERE id=?').get(id);
    if (!row) throw Object.assign(new Error('TikTok upload not found.'), { statusCode: 404 });
    return JSON.parse(String(row.data));
  }
  insert(post: TikTokPost) {
    const result = this.db.prepare('INSERT OR IGNORE INTO tiktok_posts VALUES (?,?,?,?,?)').run(post.id, post.accountId, post.exportId, post.status, JSON.stringify(post));
    if (!result.changes) throw Object.assign(new Error('This export already has a TikTok upload. Use its existing record.'), { statusCode: 409 });
    return post;
  }
  change(id: string, from: TikTokStatus, changes: Partial<TikTokPost>) {
    const next = { ...this.post(id), ...changes, updatedAt: new Date().toISOString() };
    if (!this.db.prepare('UPDATE tiktok_posts SET status=?,data=? WHERE id=? AND status=?').run(next.status, JSON.stringify(next), id, from).changes) throw Object.assign(new Error('TikTok status changed. Refresh and try again.'), { statusCode: 409 });
    return next;
  }
  recover() {
    for (const post of this.posts()) if (post.status === 'uploading') this.change(post.id, post.status, { status: 'uncertain', nextCheckAt: 0, message: 'Server stopped during upload. Check TikTok status before sending the video again.' });
  }
  videos(): TikTokVideo[] { return this.db.prepare('SELECT data FROM tiktok_videos').all().map(r => JSON.parse(String(r.data))); }
  video(id: string) { return this.videos().find(v => v.id === id); }
  saveVideo(video: TikTokVideo) {
    const existing = this.video(video.id);
    if (existing && existing.postId !== video.postId) throw new Error('This TikTok video is already linked to another export.');
    this.db.prepare('INSERT INTO tiktok_videos VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(video.id, video.postId, JSON.stringify(video));
  }
  snapshots(videoId?: string): MetricSnapshot[] {
    const rows = videoId ? this.db.prepare('SELECT data FROM tiktok_metrics WHERE video_id=? ORDER BY observed_at').all(videoId) : this.db.prepare('SELECT data FROM tiktok_metrics ORDER BY observed_at').all();
    return rows.map(r => JSON.parse(String(r.data)));
  }
  snapshot(metric: MetricSnapshot) {
    this.db.prepare('INSERT INTO tiktok_metrics VALUES (?,?,?,?,?) ON CONFLICT(video_id,observed_at,source) DO UPDATE SET data=excluded.data').run(metric.id, metric.videoId, metric.observedAt, metric.source, JSON.stringify(metric));
  }
  sync(accountId: string): { lastAt: number; nextAt: number; error: string | null } {
    const row = this.db.prepare('SELECT data FROM tiktok_sync WHERE account_id=?').get(accountId);
    return row ? JSON.parse(String(row.data)) : { lastAt: 0, nextAt: 0, error: null };
  }
  saveSync(accountId: string, state: ReturnType<TikTokStore['sync']>) { this.db.prepare('INSERT OR REPLACE INTO tiktok_sync VALUES (?,?)').run(accountId, JSON.stringify(state)); }
  close() { this.db.close(); }
}
