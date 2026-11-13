import { afterEach, expect, it, vi } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { TikTokApi, chunkPlan, uploadUrl } from '../../server/tiktok-api';
import { TikTokAuth } from '../../server/tiktok-auth';
const auth = () => new TikTokAuth({ openId: 'account', accessToken: 'secret-token', refreshToken: '', clientKey: '', clientSecret: '', directory: '/unused' });
const response = (data: unknown) => new Response(JSON.stringify({ data, error: { code: 'ok' } }));
afterEach(() => vi.restoreAllMocks());
it('pins account identity and sends inbox-only initialization without a caption or direct publish settings', async () => {
  const request = vi.fn().mockResolvedValueOnce(response({ user: { open_id: 'account', display_name: 'DevLoot' } })).mockResolvedValueOnce(response({ publish_id: 'inbox-1', upload_url: 'https://open-upload.tiktokapis.com/video/?upload_token=signed-secret' }));
  const api = new TikTokApi(auth(), request);
  expect((await api.identity()).display_name).toBe('DevLoot');
  await api.init(40_000_000);
  const [url, init] = request.mock.calls[1];
  expect(url).toBe('https://open.tiktokapis.com/v2/post/publish/inbox/video/init/');
  expect(url).not.toContain('secret-token');
  expect(init.headers.Authorization).toBe('Bearer secret-token');
  expect(JSON.parse(init.body)).toEqual({ source_info: { source: 'FILE_UPLOAD', video_size: 40_000_000, chunk_size: 10_000_000, total_chunk_count: 4 } });
});
it('rejects account mismatch and untrusted upload destinations', async () => {
  const api = new TikTokApi(auth(), vi.fn().mockResolvedValue(response({ user: { open_id: 'other', display_name: 'Other' } })));
  await expect(api.identity()).rejects.toThrow('different account');
  for (const value of ['https://example.com/video/', 'http://open-upload.tiktokapis.com/video/', 'https://upload.us.tiktokapis.com.evil.test/', 'https://user:pass@open-upload.tiktokapis.com/video/', 'https://open-upload.tiktokapis.com:444/video/']) expect(() => uploadUrl(value)).toThrow();
  expect(uploadUrl('https://upload.us.tiktokapis.com/video/?upload_token=token')).toContain('upload.us.tiktokapis.com');
});
it('plans bounded sequential chunks and merges small trailing bytes into the last chunk', () => {
  expect(chunkPlan(4_194_304)).toMatchObject({ chunk_size: 4_194_304, total_chunk_count: 1 });
  expect(chunkPlan(50_000_123)).toMatchObject({ chunk_size: 10_000_000, total_chunk_count: 5 });
  for (const size of [1, 5_000_000, 9_999_999, 10_000_001, 64_000_001, 4_000_000_000]) {
    const plan = chunkPlan(size);
    expect(plan.chunk_size * (plan.total_chunk_count - 1)).toBeLessThan(size);
    expect(size - plan.chunk_size * (plan.total_chunk_count - 1)).toBeLessThanOrEqual(128_000_000);
  }
  for (const size of [0, -1, 4_000_000_001, NaN]) expect(() => chunkPlan(size)).toThrow();
});
it('streams complete non-overlapping chunks without forwarding the bearer token', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'tiktok-upload-'));
  try {
    const file = path.join(dir, 'video.mp4'), size = 20_000_123;
    await writeFile(file, Buffer.alloc(size, 7));
    let received = 0;
    const request = vi.fn(async (_url, init) => {
      expect(init.headers.Authorization).toBeUndefined();
      expect(init.redirect).toBe('error');
      for await (const chunk of init.body) { received += chunk.length; expect(chunk[0]).toBe(7); }
      return new Response(null, { status: received === size ? 201 : 206 });
    });
    await new TikTokApi(auth(), request).upload('https://open-upload.tiktokapis.com/video/?upload_token=secret', file, size);
    expect(received).toBe(size);
    expect(request.mock.calls.map(c => c[1].headers['Content-Range'])).toEqual(['bytes 0-9999999/20000123', 'bytes 10000000-20000122/20000123']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
it('preserves exact 64-bit published video IDs before JavaScript can round them', async () => {
  const request = vi.fn().mockResolvedValue(new Response('{"data":{"status":"PUBLISH_COMPLETE","publicaly_available_post_id":[7123456789012345678]},"error":{"code":"ok"}}'));
  expect((await new TikTokApi(auth(), request).status('inbox-1')).publicaly_available_post_id).toEqual(['7123456789012345678']);
});
it('does not leak provider messages, tokens, or signed URLs on transport errors', async () => {
  const request = vi.fn().mockRejectedValue(new Error('Bad secret-token and signed-url'));
  await expect(new TikTokApi(auth(), request).identity()).rejects.toThrow('TikTok request interrupted');
  request.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'expired', message: 'secret-token' } }), { status: 401 }));
  try { await new TikTokApi(auth(), request).identity(); } catch (e) { expect(String(e)).not.toContain('secret-token'); }
});
it('rejects video responses outside the ownership-checked requested ID set', async () => {
  const request = vi.fn().mockResolvedValue(response({ videos: [{ id: '7123456789012345679', create_time: 1, duration: 60, title: 'Other', view_count: 1, like_count: 0, comment_count: 0, share_count: 0 }] }));
  await expect(new TikTokApi(auth(), request).videos(['7123456789012345678'])).rejects.toThrow('outside');
});
