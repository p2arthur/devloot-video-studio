import { expect, it, vi } from 'vitest';
import { InstagramApi } from '../../server/instagram-api';
const options = { accountId: '123', token: 'secret-token', version: 'v27.0' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
it('uses the documented Facebook Page identity and Reel container requests', async () => {
  const request = vi.fn().mockResolvedValueOnce(json({ instagram_business_account: { id: '123', username: 'devloot' } })).mockResolvedValueOnce(json({ id: '456' }));
  const api = new InstagramApi(options, request);
  expect(await api.identity()).toEqual({ id: '123', username: 'devloot' });
  expect(await api.create('Hello & goodbye', true, true)).toBe('456');
  const [url, init] = request.mock.calls[1];
  expect(url).toBe('https://graph.facebook.com/v27.0/123/media');
  expect(url).not.toContain(options.token);
  expect(init.headers.Authorization).toBe('Bearer secret-token');
  expect(Object.fromEntries(init.body)).toEqual({ media_type: 'REELS', upload_type: 'resumable', caption: 'Hello & goodbye', share_to_feed: 'true', is_ai_generated: 'true' });
  expect(init.redirect).toBe('error');
});
it('refuses tokens linked to a different Instagram account', async () => {
  const api = new InstagramApi(options, vi.fn().mockResolvedValue(json({ instagram_business_account: { id: '999', username: 'wrong' } })));
  await expect(api.identity()).rejects.toThrow('does not link');
});
it('verifies a Unified Login token against the Instagram profile without looking up a Page', async () => {
  const request = vi.fn().mockResolvedValueOnce(json({ id: '123', username: 'github_trends' }))
    .mockResolvedValueOnce(json({ id: '999', username: 'other' }));
  const api = new InstagramApi({ ...options, login: 'unified' }, request);
  expect(await api.identity()).toEqual({ id: '123', username: 'github_trends' });
  expect(request.mock.calls[0][0]).toBe('https://graph.facebook.com/v27.0/123?fields=id,username');
  expect(request.mock.calls[0][1].headers.Authorization).toBe('Bearer secret-token');
  await expect(api.identity()).rejects.toThrow('does not match INSTAGRAM_ACCOUNT_ID');
});
it('does not leak API error bodies or transport errors containing credentials', async () => {
  const request = vi.fn().mockResolvedValueOnce(json({ error: { code: 190, message: 'Bad secret-token' } }, 401)).mockRejectedValueOnce(new Error('Failed secret-token'));
  const api = new InstagramApi(options, request);
  await expect(api.identity()).rejects.toThrow('HTTP 401, code 190');
  try { await api.identity(); } catch (e) { expect(String(e)).not.toContain(options.token); }
});
it('checks current quota, rejects unsafe response IDs, and accepts only Instagram permalinks', async () => {
  const request = vi.fn().mockResolvedValueOnce(json({ data: [{ quota_usage: 100, config: { quota_total: 100 } }] })).mockResolvedValueOnce(json({ id: '../evil' })).mockResolvedValueOnce(json({ permalink: 'javascript:alert(1)' }));
  const api = new InstagramApi(options, request);
  await expect(api.checkLimit()).rejects.toThrow('quota');
  await expect(api.publish('456')).rejects.toThrow();
  expect(await api.permalink('789')).toBeUndefined();
});
it('rejects malformed configuration before a network request', async () => {
  const request = vi.fn();
  const api = new InstagramApi({ ...options, version: '../evil' }, request);
  await expect(api.identity()).rejects.toThrow('API version');
  expect(request).not.toHaveBeenCalled();
});
it('reads comments via the fixed Graph host and uses the comment ID as the private-reply recipient', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(json({ data: [{ id: '456', text: 'arrow', timestamp: '2026-11-09T12:00:00+0000', username: 'viewer' }], paging: { next: 'https://example.test/?access_token=secret-token', cursors: { after: 'a&b' } } }))
    .mockResolvedValueOnce(json({ data: [] }))
    .mockResolvedValueOnce(json({ recipient_id: '777', message_id: 'mid.example' }))
    .mockResolvedValueOnce(json({ id: '999' }));
  const api = new InstagramApi(options, request);
  const page = await api.comments('789');
  expect(page.comments[0].id).toBe('456');
  await api.comments('789', page.after);
  await api.sendPrivateReply('456', 'Here is the repo.');
  await api.replyToComment('456', 'Sent.');
  const next = new URL(request.mock.calls[1][0]);
  expect(next.hostname).toBe('graph.facebook.com');
  expect(next.searchParams.get('after')).toBe('a&b');
  expect(next.searchParams.has('access_token')).toBe(false);
  expect(request.mock.calls[2][0]).toBe('https://graph.facebook.com/v27.0/123/messages');
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({ recipient: { comment_id: '456' }, message: { text: 'Here is the repo.' } });
  expect(request.mock.calls[3][0]).toBe('https://graph.facebook.com/v27.0/456/replies');
});
it('streams raw local video bytes with the resumable-upload headers', async () => {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'instagram-api-'));
  try {
    const file = join(dir, 'video.mp4');
    await writeFile(file, 'video-bytes');
    const request = vi.fn(async (_url, init) => {
      const chunks = [];
      for await (const chunk of init.body) chunks.push(chunk);
      expect(Buffer.concat(chunks).toString()).toBe('video-bytes');
      return json({ success: true });
    });
    const api = new InstagramApi(options, request);
    await api.upload('456', file, 11);
    expect(request.mock.calls[0][0]).toBe('https://rupload.facebook.com/ig-api-upload/v27.0/456');
    expect(request.mock.calls[0][1].headers).toMatchObject({ Authorization: 'OAuth secret-token', offset: '0', file_size: '11', 'Content-Length': '11' });
  } finally { await rm(dir, { recursive: true, force: true }); }
});
