import { createHash, randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { TikTokAuth } from './tiktok-auth';

const scopes = ['user.info.basic', 'video.upload', 'video.list'];
const cookieName = 'tiktok_oauth_session';
const cookiePath = '/api/tiktok/oauth';
const maxAge = 600;
type Attempt = { state: string; session: string; verifier: string; expiresAt: number };

export class TikTokOAuth {
  private attempt?: Attempt;
  private exchanging = false;
  readonly origin: string;
  readonly redirectUri: string;
  constructor(readonly auth: TikTokAuth, port: number, private request: typeof fetch = fetch) {
    this.origin = `http://127.0.0.1:${port}`;
    this.redirectUri = `${this.origin}${cookiePath}/callback`;
  }
  setup() { return { available: this.auth.appConfigured, redirectUri: this.redirectUri, scopes }; }
  begin() {
    if (!this.auth.appConfigured) throw new Error('Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in .env, then restart the studio.');
    if (this.exchanging) throw new Error('TikTok authorization is still completing. Wait before reconnecting.');
    const state = randomBytes(32).toString('hex'), session = randomBytes(32).toString('hex'), verifier = randomBytes(32).toString('hex');
    this.attempt = { state, session, verifier, expiresAt: Date.now() + maxAge * 1000 };
    const url = new URL('https://www.tiktok.com/v2/auth/authorize/');
    url.search = new URLSearchParams({ client_key: this.auth.options.clientKey, response_type: 'code', scope: scopes.join(','), redirect_uri: this.redirectUri, state,
      // TikTok Desktop Login Kit specifically requires SHA256 encoded as hex.
      code_challenge: createHash('sha256').update(verifier).digest('hex'), code_challenge_method: 'S256' }).toString();
    return { url: url.href, cookie: `${cookieName}=${session}; HttpOnly; SameSite=Lax; Path=${cookiePath}; Max-Age=${maxAge}` };
  }
  async complete(query: unknown, cookies = '') {
    const input = z.object({ state: z.string().max(200), code: z.string().min(1).max(4096).optional(), error: z.string().max(200).optional() }).parse(query);
    const session = cookies.split(';').map(value => value.trim()).find(value => value.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    const attempt = this.attempt;
    if (!attempt || attempt.expiresAt <= Date.now() || input.state !== attempt.state || session !== attempt.session) throw new Error('Authorization expired or did not start in this browser. Connect TikTok again from the studio.');
    this.attempt = undefined; // A code/state can be used only once, including on denial or transport failure.
    if (input.error || !input.code) throw new Error('TikTok authorization was cancelled. Your existing connection has not changed.');
    this.exchanging = true;
    try {
      let body: unknown;
      try {
        const response = await this.request('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
          body: new URLSearchParams({ client_key: this.auth.options.clientKey, client_secret: this.auth.options.clientSecret, code: input.code, grant_type: 'authorization_code', redirect_uri: this.redirectUri, code_verifier: attempt.verifier }) });
        if (!response.ok) throw new Error('Exchange rejected');
        body = await response.json();
      } catch { throw new Error('TikTok authorization could not be completed. Check app approval and start a new connection attempt.'); }
      await this.auth.acceptAuthorization(body);
    } finally { this.exchanging = false; }
  }
}

export function tiktokOAuthRoutes(app: FastifyInstance, oauth: TikTokOAuth) {
  app.get('/api/tiktok/oauth/setup', async (_req, reply) => reply.header('Cache-Control', 'no-store').send(oauth.setup()));
  app.post('/api/tiktok/oauth/start', async (req, reply) => {
    if (req.headers.origin !== oauth.origin || req.headers.host !== new URL(oauth.origin).host || !req.headers['content-type']?.startsWith('application/json')) return reply.code(403).send({ error: `Start the connection from ${oauth.origin}/#tiktok.` });
    const result = oauth.begin();
    return reply.header('Cache-Control', 'no-store').header('Set-Cookie', result.cookie).send({ url: result.url });
  });
  app.get('/api/tiktok/oauth/callback', { logLevel: 'silent' }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store').header('Referrer-Policy', 'no-referrer')
      .header('Set-Cookie', `${cookieName}=; HttpOnly; SameSite=Lax; Path=${cookiePath}; Max-Age=0`);
    if (req.headers.host !== new URL(oauth.origin).host) return reply.code(403).send({ error: 'Wrong callback host.' });
    try {
      await oauth.complete(req.query, req.headers.cookie);
      return reply.redirect('/#tiktok');
    } catch {
      // Never reflect provider errors, authorization codes, or token responses into HTML/logs.
      reply.header('Content-Security-Policy', "default-src 'none'; base-uri 'none'; frame-ancestors 'none'");
      return reply.code(400).type('text/html').send('<!doctype html><html lang="en"><meta charset="utf-8"><title>TikTok connection not completed</title><h1>TikTok connection not completed</h1><p>The request may have expired, been declined, lacked required permissions, or selected a different account. Your existing connection was not replaced unless fresh credentials were saved successfully.</p><p><a href="/#tiktok">Return to the studio and connect again</a></p></html>');
    }
  });
}
