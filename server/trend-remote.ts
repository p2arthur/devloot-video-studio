import type { TrendBackend } from './trend-routes';

export function remoteTrendBackend(address: string, token: string, request = fetch): TrendBackend {
  const url = new URL(address);
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) || url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
    throw new Error('TRENDS_REMOTE_URL must be an HTTPS origin (HTTP is allowed on localhost).');
  }
  if (!token) throw new Error('Set TRENDS_API_TOKEN to connect the studio to the hosted trend collector.');

  async function send<T>(path: string, method = 'GET', body?: object): Promise<T> {
    let response: Response;
    try {
      response = await request(new URL(path, url), {
        method, redirect: 'error', signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch { throw Object.assign(new Error('Could not reach the hosted trend collector.'), { statusCode: 502 }); }
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      const message = response.status === 401 ? 'Hosted trends rejected the studio token. Check TRENDS_API_TOKEN.'
        : response.status === 404 && method === 'PATCH' ? 'Repository not found' : 'The hosted trend collector returned an error.';
      throw Object.assign(new Error(message), { statusCode: response.status === 404 && method === 'PATCH' ? 404 : 502 });
    }
    try { return await response.json() as T; }
    catch { throw Object.assign(new Error('The hosted trend collector returned an invalid response.'), { statusCode: 502 }); }
  }

  return {
    response: () => send('/api/trends'),
    scan: async () => { await send('/api/trends/scan', 'POST'); },
    pause: paused => send('/api/trends/collector', 'PUT', { paused }),
    update: async (id, change) => { await send(`/api/trends/${id}`, 'PATCH', change); },
  };
}
