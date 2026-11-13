import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, rename, mkdir, chmod, realpath, unlink } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
export interface TikTokAuthOptions { openId: string; accessToken: string; refreshToken: string; clientKey: string; clientSecret: string; directory: string; }
const tokenSchema = z.object({ access_token: z.string().min(1), refresh_token: z.string().min(1), open_id: z.string().min(1), expires_in: z.number().positive(), refresh_expires_in: z.number().positive(), scope: z.string() });
type SavedToken = z.infer<typeof tokenSchema> & { expiresAt: number; refreshExpiresAt: number; seed: string; oauth?: boolean };
export class TikTokAuth {
  private current?: SavedToken;
  private pending?: Promise<string>;
  private loaded = false;
  private blocked = false;
  private readonly seed: string;
  constructor(readonly options: TikTokAuthOptions, private request: typeof fetch = fetch) {
    this.options = { ...options };
    this.seed = createHash('sha256').update(JSON.stringify([options.openId, options.clientKey, options.accessToken, options.refreshToken, options.clientSecret])).digest('hex');
  }
  get configured() { return !!this.options.openId && (!!this.options.accessToken || this.autoRefresh); }
  get appConfigured() { return !!this.options.clientKey && !!this.options.clientSecret; }
  get autoRefresh() { return !!(this.current?.refresh_token || this.options.refreshToken) && this.appConfigured; }
  private get filename() { return path.join(this.options.directory, 'tokens.json'); }
  async initialize() {
    if (this.loaded) return;
    try {
      const data = JSON.parse(await readFile(this.filename, 'utf8')) as SavedToken;
      if (data.seed === this.seed) {
        tokenSchema.parse(data);
        if (!Number.isFinite(data.expiresAt) || !Number.isFinite(data.refreshExpiresAt) || (this.options.openId && data.open_id !== this.options.openId)) throw new Error('Invalid saved authorization');
        if (data.oauth || data.open_id === this.options.openId) {
          this.current = data;
          this.options.openId = data.open_id;
        }
      }
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error('Cannot read the saved TikTok tokens. Restore the private token file or reauthorize.'); }
    this.loaded = true;
  }
  private async prepareDirectory() {
    await mkdir(this.options.directory, { recursive: true, mode: 0o700 });
    if ((await realpath(this.options.directory)) !== path.resolve(this.options.directory)) throw new Error('Token directory must not be a symlink.');
    await chmod(this.options.directory, 0o700);
  }
  private async save(token: SavedToken) {
    await this.prepareDirectory();
    const temporary = `${this.filename}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(token), { mode: 0o600, flag: 'wx' });
    await rename(temporary, this.filename);
  }
  async acceptAuthorization(body: unknown) {
    // Wait for any in-flight rotation before replacing the same account's credentials.
    await this.pending?.catch(() => undefined);
    await this.initialize();
    const token = tokenSchema.parse(body);
    const scopes = new Set(token.scope.split(/[ ,]+/));
    if (!['user.info.basic', 'video.upload', 'video.list'].every(scope => scopes.has(scope))) throw new Error('Authorize profile access, video uploads, and video metrics to connect this studio.');
    if (this.options.openId && token.open_id !== this.options.openId) throw new Error('This is a different TikTok account. Reconnect the original account so queued uploads keep their destination.');
    const now = Date.now();
    const saved = { ...token, expiresAt: now + token.expires_in * 1000, refreshExpiresAt: now + token.refresh_expires_in * 1000, seed: this.seed, oauth: true };
    await this.save(saved);
    await unlink(path.join(this.options.directory, 'refresh-pending')).catch(error => { if (error.code !== 'ENOENT') throw error; });
    this.current = saved; this.options.openId = token.open_id; this.blocked = false;
  }
  token(): Promise<string> {
    if (this.pending) return this.pending;
    this.pending = this.loadOrRefresh().finally(() => { this.pending = undefined; });
    return this.pending;
  }
  private async loadOrRefresh() {
    await this.initialize();
    if (!this.configured) throw new Error('Configure TIKTOK_OPEN_ID and TikTok authorization tokens, then restart.');
    if (!this.autoRefresh) return this.options.accessToken;
    if (this.blocked) throw new Error('TikTok token refresh needs attention. Reauthorize the account and replace the tokens in .env.');
    if (this.current && this.current.expiresAt > Date.now() + 300_000) return this.current.access_token;
    if (this.current && this.current.refreshExpiresAt <= Date.now()) throw new Error('TikTok authorization expired. Reauthorize the account.');
    // A rotating refresh token must not be blindly retried after an uncertain response.
    this.blocked = true;
    try {
      await this.prepareDirectory();
      const marker = path.join(this.options.directory, 'refresh-pending');
      try { await readFile(marker); throw new Error('A previous token refresh was interrupted. Reauthorize and remove the refresh-pending marker.'); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      await writeFile(marker, 'A token refresh may have rotated the credential. Reauthorize before retrying.\n', { mode: 0o600, flag: 'wx' });
      const response = await this.request('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
        body: new URLSearchParams({ client_key: this.options.clientKey, client_secret: this.options.clientSecret, grant_type: 'refresh_token', refresh_token: this.current?.refresh_token || this.options.refreshToken }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error('Refresh rejected');
      const token = tokenSchema.parse(body);
      if (token.open_id !== this.options.openId) throw new Error('Account mismatch');
      const now = Date.now();
      this.current = { ...token, expiresAt: now + token.expires_in * 1000, refreshExpiresAt: now + token.refresh_expires_in * 1000, seed: this.seed, oauth: this.current?.oauth };
      await this.save(this.current);
      await unlink(marker);
      this.blocked = false;
      return this.current.access_token;
    } catch { throw new Error('TikTok token refresh failed or was interrupted. Reauthorize; inspect the private refresh-pending marker before retrying.'); }
  }
}
