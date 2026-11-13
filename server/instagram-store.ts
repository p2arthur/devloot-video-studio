import { DatabaseSync } from 'node:sqlite';
import type { InstagramPost, PostStatus } from '../shared/instagram';

type ReplyState = 'sending_dm' | 'dm_sent' | 'sending_public' | 'complete';

export class InstagramStore {
  private db: DatabaseSync;
  constructor(filename: string) {
    this.db = new DatabaseSync(filename);
    this.db.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS instagram_posts (
        id TEXT PRIMARY KEY, account_id TEXT NOT NULL, export_id TEXT NOT NULL,
        status TEXT NOT NULL, scheduled_at TEXT NOT NULL, data TEXT NOT NULL,
        UNIQUE(account_id, export_id)
      );
      CREATE TABLE IF NOT EXISTS instagram_comment_deliveries (
        account_id TEXT NOT NULL, media_id TEXT NOT NULL, comment_id TEXT NOT NULL, state TEXT NOT NULL,
        PRIMARY KEY (account_id, comment_id)
      );
      CREATE INDEX IF NOT EXISTS instagram_comment_deliveries_media ON instagram_comment_deliveries (account_id, media_id, state);`);
  }
  all(): InstagramPost[] {
    return this.db.prepare('SELECT data FROM instagram_posts ORDER BY scheduled_at DESC').all().map(r => JSON.parse(String(r.data)));
  }
  get(id: string): InstagramPost {
    const row = this.db.prepare('SELECT data FROM instagram_posts WHERE id=?').get(id);
    if (!row) throw Object.assign(new Error('Instagram post not found.'), { statusCode: 404 });
    return JSON.parse(String(row.data));
  }
  insert(post: InstagramPost) {
    const result = this.db.prepare('INSERT OR IGNORE INTO instagram_posts VALUES (?,?,?,?,?,?)').run(post.id, post.accountId, post.exportId, post.status, post.scheduledAt, JSON.stringify(post));
    if (!result.changes) throw Object.assign(new Error('This export already has an Instagram post. Use its existing posting record.'), { statusCode: 409 });
    return post;
  }
  transition(id: string, from: PostStatus, changes: Partial<InstagramPost>) {
    const next = { ...this.get(id), ...changes, updatedAt: new Date().toISOString() };
    const result = this.db.prepare('UPDATE instagram_posts SET status=?, scheduled_at=?, data=? WHERE id=? AND status=?').run(next.status, next.scheduledAt, JSON.stringify(next), id, from);
    if (!result.changes) throw Object.assign(new Error('Posting status changed. Refresh before trying again.'), { statusCode: 409 });
    return next;
  }
  recover() {
    for (const post of this.all()) {
      if (post.status === 'publishing') this.transition(post.id, post.status, { status: 'uncertain', message: 'Server stopped during publishing. Check Instagram status before taking further action.' });
      else if (['uploading', 'processing'].includes(post.status)) this.transition(post.id, post.status, { status: 'failed', message: 'Server stopped before publishing. You can retry this upload.' });
    }
  }
  replyPosts(accountId: string) {
    return this.db.prepare(`SELECT data FROM instagram_posts WHERE account_id=? AND status='published'
      AND json_extract(data, '$.commentRule') IS NOT NULL AND json_extract(data, '$.mediaId') IS NOT NULL
      ORDER BY scheduled_at DESC`).all(accountId).map(row => JSON.parse(String(row.data)) as InstagramPost);
  }
  claimReply(accountId: string, mediaId: string, commentId: string) {
    return !!this.db.prepare("INSERT OR IGNORE INTO instagram_comment_deliveries VALUES (?, ?, ?, 'sending_dm')").run(accountId, mediaId, commentId).changes;
  }
  releaseReply(accountId: string, commentId: string) {
    this.db.prepare("DELETE FROM instagram_comment_deliveries WHERE account_id=? AND comment_id=? AND state='sending_dm'").run(accountId, commentId);
  }
  advanceReply(accountId: string, commentId: string, from: ReplyState, to: ReplyState) {
    return !!this.db.prepare('UPDATE instagram_comment_deliveries SET state=? WHERE account_id=? AND comment_id=? AND state=?').run(to, accountId, commentId, from).changes;
  }
  pendingPublicReplies(accountId: string, mediaId: string) {
    return this.db.prepare("SELECT comment_id FROM instagram_comment_deliveries WHERE account_id=? AND media_id=? AND state='dm_sent'").all(accountId, mediaId).map(row => String(row.comment_id));
  }
  replyCounts(accountId: string, mediaId: string) {
    const row = this.db.prepare(`SELECT COUNT(*) FILTER (WHERE state IN ('dm_sent', 'sending_public', 'complete')) AS sent,
      COUNT(*) FILTER (WHERE state='complete') AS confirmed,
      COUNT(*) FILTER (WHERE state IN ('sending_dm', 'sending_public')) AS review
      FROM instagram_comment_deliveries WHERE account_id=? AND media_id=?`).get(accountId, mediaId)!;
    return { sent: Number(row.sent), confirmed: Number(row.confirmed), review: Number(row.review) };
  }
  close() { this.db.close(); }
}
