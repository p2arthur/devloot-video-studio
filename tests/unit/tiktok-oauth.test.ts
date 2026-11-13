import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtemp, realpath, readFile, stat, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import Fastify from 'fastify';
import { TikTokAuth, type TikTokAuthOptions } from '../../server/tiktok-auth';
import { TikTokOAuth, tiktokOAuthRoutes } from '../../server/tiktok-oauth';

let root: string, options: TikTokAuthOptions;
const token = () => ({ access_token: 'access-secret', refresh_token: 'refresh-secret', open_id: 'account', expires_in: 3600, refresh_expires_in: 86400, scope: 'user.info.basic,video.upload,video.list' });
beforeEach(async () => {
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), 'tiktok-oauth-')));
  options = { openId: '', accessToken: '', refreshToken: '', clientKey: 'app-key', clientSecret: 'app-secret', directory: path.join(root, 'private') };
});
afterEach(async () => { vi.restoreAllMocks(); await rm(root, { recursive: true, force: true }); });
function fixture(body: unknown = token()) {
  const request = vi.fn().mockImplementation(async () => new Response(JSON.stringify(body)));
  const auth = new TikTokAuth(options, request);
  const oauth = new TikTokOAuth(auth, 4318, request);
  return { auth, oauth, request };
}
function attempt(oauth: TikTokOAuth) {
  const start = oauth.begin(); const url = new URL(start.url);
  return { start, url, query: { code: 'one-use-code', state: url.searchParams.get('state')! } };
}

it('exchanges a browser-bound PKCE grant, restores it after restart, and refreshes using saved credentials', async () => {
  const { auth, oauth, request } = fixture();
  const { start, url, query } = attempt(oauth);
  expect(url.origin).toBe('https://www.tiktok.com');
  expect(url.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:4318/api/tiktok/oauth/callback');
  expect(url.searchParams.get('scope')).toBe(token().scope);
  expect(start.cookie).toContain('HttpOnly; SameSite=Lax');
  await oauth.complete(query, start.cookie);
  const body = request.mock.calls[0][1].body as URLSearchParams;
  expect(body.get('grant_type')).toBe('authorization_code');
  expect(body.get('code')).toBe('one-use-code');
  expect(body.get('client_secret')).toBe('app-secret');
  expect(body.get('code_verifier')).toHaveLength(64);
  expect(url.searchParams.get('code_challenge')).toBe(createHash('sha256').update(body.get('code_verifier')!).digest('hex'));
  expect(auth.options.openId).toBe('account');
  expect(await auth.token()).toBe('access-secret');
  expect((await stat(path.join(options.directory, 'tokens.json'))).mode & 0o777).toBe(0o600);
  const restored = new TikTokAuth(options, request);
  await restored.initialize();
  expect(restored.configured).toBe(true);
  expect(restored.autoRefresh).toBe(true);
  expect(restored.options.openId).toBe('account');
  expect(await restored.token()).toBe('access-secret');
  expect(request).toHaveBeenCalledTimes(1);
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 3400_000);
  await restored.token();
  expect(request.mock.calls[1][1].body.get('refresh_token')).toBe('refresh-secret');
});
it('rejects a missing browser cookie, wrong state, expired attempts, and replay before token exchange', async () => {
  const { oauth, request } = fixture();
  const { start, query } = attempt(oauth);
  await expect(oauth.complete(query)).rejects.toThrow('did not start');
  await expect(oauth.complete({ ...query, state: 'forged' }, start.cookie)).rejects.toThrow('did not start');
  expect(request).not.toHaveBeenCalled();
  await oauth.complete(query, start.cookie);
  await expect(oauth.complete(query, start.cookie)).rejects.toThrow('did not start');
  const next = attempt(oauth);
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 601_000);
  await expect(oauth.complete(next.query, next.start.cookie)).rejects.toThrow('expired');
  expect(request).toHaveBeenCalledTimes(1);
});
it('consumes denied and uncertain attempts without retries or leaking transport details', async () => {
  const { oauth, request } = fixture();
  const denied = attempt(oauth);
  await expect(oauth.complete({ state: denied.query.state, error: 'access_denied' }, denied.start.cookie)).rejects.toThrow('cancelled');
  expect(request).not.toHaveBeenCalled();
  const interrupted = attempt(oauth);
  request.mockRejectedValueOnce(new Error('sensitive provider error'));
  await expect(oauth.complete(interrupted.query, interrupted.start.cookie)).rejects.toThrow('could not be completed');
  await expect(oauth.complete(interrupted.query, interrupted.start.cookie)).rejects.toThrow('did not start');
  expect(request).toHaveBeenCalledTimes(1);
});
it('requires the requested scopes and refuses to replace an existing destination account', async () => {
  const { auth } = fixture();
  await expect(auth.acceptAuthorization({ ...token(), scope: 'user.info.basic' })).rejects.toThrow('metrics');
  expect(auth.configured).toBe(false);
  await auth.acceptAuthorization(token());
  await expect(auth.acceptAuthorization({ ...token(), open_id: 'different-account' })).rejects.toThrow('different TikTok account');
  expect(auth.options.openId).toBe('account');
  expect(JSON.parse(await readFile(path.join(options.directory, 'tokens.json'), 'utf8')).open_id).toBe('account');
});
it('recovers a blocked refresh only after a fresh authorization and ignores credentials from another app', async () => {
  const { auth } = fixture();
  await auth.acceptAuthorization(token());
  await writeFile(path.join(options.directory, 'refresh-pending'), 'uncertain');
  await auth.acceptAuthorization({ ...token(), access_token: 'new-access' });
  await expect(stat(path.join(options.directory, 'refresh-pending'))).rejects.toThrow();
  const other = new TikTokAuth({ ...options, clientKey: 'different-app' });
  await other.initialize();
  expect(other.configured).toBe(false);
});
it('gates authorization start on same-origin JSON and returns no secrets through setup or callback', async () => {
  const { oauth, auth, request } = fixture();
  const app = Fastify(); tiktokOAuthRoutes(app, oauth);
  try {
    const setup = await app.inject({ url: '/api/tiktok/oauth/setup' });
    expect(setup.json()).toMatchObject({ available: true });
    expect(setup.body).not.toMatch(/app-secret|access-secret|refresh-secret/);
    for (const origin of [undefined, 'https://evil.example', 'http://localhost:4318']) {
      expect((await app.inject({ method: 'POST', url: '/api/tiktok/oauth/start', headers: { host: '127.0.0.1:4318', ...(origin ? { origin } : {}) }, payload: {} })).statusCode).toBe(403);
    }
    const start = await app.inject({ method: 'POST', url: '/api/tiktok/oauth/start', headers: { host: '127.0.0.1:4318', origin: 'http://127.0.0.1:4318' }, payload: {} });
    expect(start.statusCode).toBe(200);
    const url = new URL(start.json().url);
    const callback = `/api/tiktok/oauth/callback?state=${url.searchParams.get('state')}&code=secret-code`;
    const result = await app.inject({ url: callback, headers: { host: '127.0.0.1:4318', cookie: String(start.headers['set-cookie']).split(';')[0] } });
    expect(result.statusCode).toBe(302);
    expect(result.headers.location).toBe('/#tiktok');
    expect(result.headers['referrer-policy']).toBe('no-referrer');
    expect(result.body).not.toContain('secret');
    expect(auth.configured).toBe(true);
    const replay = await app.inject({ url: callback, headers: { host: '127.0.0.1:4318' } });
    expect(replay.statusCode).toBe(400);
    expect(replay.body).not.toContain('secret-code');
    expect(request).toHaveBeenCalledTimes(1);
  } finally { await app.close(); }
});
it('does not enable connection when the developer app is not configured', () => {
  const oauth = new TikTokOAuth(new TikTokAuth({ ...options, clientSecret: '' }), 4318);
  expect(oauth.setup().available).toBe(false);
  expect(() => oauth.begin()).toThrow('TIKTOK_CLIENT_KEY');
});
