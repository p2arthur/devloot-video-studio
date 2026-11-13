import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtemp, realpath, readFile, stat, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { TikTokAuth, type TikTokAuthOptions } from '../../server/tiktok-auth';
let root: string, options: TikTokAuthOptions;
beforeEach(async () => {
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), 'tiktok-auth-')));
  options = { openId: 'account', accessToken: 'initial-access', refreshToken: 'initial-refresh', clientKey: 'key', clientSecret: 'secret', directory: path.join(root, 'private') };
});
afterEach(async () => { vi.restoreAllMocks(); await rm(root, { recursive: true, force: true }); });
const reply = (access: string, refresh: string) => new Response(JSON.stringify({ access_token: access, refresh_token: refresh, open_id: 'account', expires_in: 3600, refresh_expires_in: 86400, scope: 'user.info.basic,video.upload,video.list' }));
it('shares concurrent refreshes and persists rotated tokens with private permissions', async () => {
  const request = vi.fn().mockResolvedValue(reply('access-1', 'refresh-1'));
  const auth = new TikTokAuth(options, request);
  expect(await Promise.all([auth.token(), auth.token()])).toEqual(['access-1', 'access-1']);
  expect(request).toHaveBeenCalledTimes(1);
  expect((await stat(path.join(options.directory, 'tokens.json'))).mode & 0o777).toBe(0o600);
  expect((await stat(options.directory)).mode & 0o777).toBe(0o700);
  expect(JSON.parse(await readFile(path.join(options.directory, 'tokens.json'), 'utf8')).refresh_token).toBe('refresh-1');
  expect(await new TikTokAuth(options, request).token()).toBe('access-1');
  expect(request).toHaveBeenCalledTimes(1);
});
it('uses response lifetimes and the latest refresh token on the next renewal', async () => {
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  const request = vi.fn().mockResolvedValueOnce(reply('access-1', 'refresh-1')).mockResolvedValueOnce(reply('access-2', 'refresh-2'));
  const auth = new TikTokAuth(options, request);
  await auth.token(); clock.mockReturnValue(now + 3400_000);
  expect(await auth.token()).toBe('access-2');
  expect(request.mock.calls[1][1].body.get('refresh_token')).toBe('refresh-1');
});
it('blocks retries after uncertain rotation, including after restart', async () => {
  const request = vi.fn().mockRejectedValue(new Error('Secret-token transport failure'));
  const auth = new TikTokAuth(options, request);
  await expect(auth.token()).rejects.toThrow('refresh failed');
  await expect(auth.token()).rejects.toThrow('needs attention');
  await expect(new TikTokAuth(options, request).token()).rejects.toThrow('refresh failed');
  expect(request).toHaveBeenCalledTimes(1);
});
it('supports a manually renewed access token without saving it to disk', async () => {
  const request = vi.fn();
  const auth = new TikTokAuth({ ...options, refreshToken: '' }, request);
  expect(await auth.token()).toBe('initial-access');
  expect(request).not.toHaveBeenCalled();
  await expect(stat(options.directory)).rejects.toThrow();
});
it('refuses an account change in the token refresh response', async () => {
  const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ access_token: 'other-token', refresh_token: 'other-refresh', open_id: 'other', expires_in: 3600, refresh_expires_in: 86400, scope: '' })));
  await expect(new TikTokAuth(options, request).token()).rejects.toThrow('refresh failed');
  await expect(stat(path.join(options.directory, 'tokens.json'))).rejects.toThrow();
});
