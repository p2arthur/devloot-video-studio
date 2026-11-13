import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { InstagramPost } from '../../shared/instagram';
import type { SprintEpisode } from '../../shared/sprint';
import { InstagramApi, InstagramApiError } from '../../server/instagram-api';
import { InstagramCommentReplies } from '../../server/instagram-comment-replies';
import { InstagramStore } from '../../server/instagram-store';

let store: InstagramStore, api: InstagramApi, post: InstagramPost;
let replies: InstagramCommentReplies;
const repoUrl = 'https://github.com/excalidraw/excalidraw';
const guideUrl = 'https://devloot.xyz/blog/excalidraw-architecture-diagram-quickstart/';
const comment = (id: string, text = 'Arrow!', username = 'viewer') => ({ id, text, username, timestamp: new Date().toISOString() });

beforeEach(() => {
  store = new InstagramStore(':memory:');
  api = new InstagramApi({ accountId: '123', token: 'test-secret', version: 'v27.0' });
  vi.spyOn(api, 'identity').mockResolvedValue({ id: '123', username: 'github_trends' });
  vi.spyOn(api, 'comments').mockResolvedValue({ comments: [comment('456')], after: undefined });
  vi.spyOn(api, 'sendPrivateReply').mockResolvedValue();
  vi.spyOn(api, 'replyToComment').mockResolvedValue();
  replies = new InstagramCommentReplies(store, api, true);
  const now = new Date().toISOString();
  post = { id: 'post', accountId: '123', projectId: 'project', exportId: 'final', video: 'video.mp4', videoHash: 'hash',
    caption: '', shareToFeed: true, isAiGenerated: true, scheduledAt: now, createdAt: now, updatedAt: now,
    status: 'published', message: 'Published.', mediaId: '789', publishedAt: now, commentRule: { keyword: 'arrow', repoUrl, guideUrl },
  };
});

afterEach(async () => { await replies.stop(); store.close(); vi.restoreAllMocks(); });

it('only answers whole keyword matches on published Reels and confirms the DM in public', async () => {
  store.insert({ ...post, status: 'queued' });
  await replies.tick();
  expect(api.comments).not.toHaveBeenCalled();
  store.transition(post.id, 'queued', { status: 'published' });
  vi.mocked(api.comments).mockResolvedValueOnce({ comments: [comment('457', 'arrows'), comment('458', 'arrow', 'github_trends'), comment('456', 'Can I get ARROW?')], after: 'next' })
    .mockResolvedValueOnce({ comments: [comment('456'), { ...comment('459'), timestamp: '2020-01-01T00:00:00Z' }], after: 'older' });
  await Promise.all([replies.tick(), replies.tick()]);
  expect(api.comments).toHaveBeenCalledTimes(2);
  expect(api.sendPrivateReply).toHaveBeenCalledExactlyOnceWith('456', expect.stringContaining(`${repoUrl}\n${guideUrl}`), expect.any(AbortSignal));
  expect(api.sendPrivateReply).toHaveBeenCalledBefore(vi.mocked(api.replyToComment));
  expect(replies.progress(post)).toMatchObject({ sent: 1, confirmed: 1, review: 0 });
  await new InstagramCommentReplies(store, api, true).tick();
  expect(api.sendPrivateReply).toHaveBeenCalledTimes(1);
});

it('does not resend an uncertain DM or claim publicly that it was sent', async () => {
  store.insert(post);
  vi.mocked(api.sendPrivateReply).mockRejectedValueOnce(new Error('Request timed out'));
  await replies.tick();
  await new InstagramCommentReplies(store, api, true).tick();
  expect(api.sendPrivateReply).toHaveBeenCalledTimes(1);
  expect(api.replyToComment).not.toHaveBeenCalled();
  expect(replies.progress(post)).toMatchObject({ sent: 0, confirmed: 0, review: 1 });
});

it('resumes a confirmed DM’s public reply after a definite permission rejection without repeating the DM', async () => {
  store.insert(post);
  vi.mocked(api.replyToComment).mockRejectedValueOnce(new InstagramApiError(403, 200));
  await replies.tick();
  expect(replies.progress(post)).toMatchObject({ sent: 1, confirmed: 0, review: 0 });
  await new InstagramCommentReplies(store, api, true).tick();
  expect(api.sendPrivateReply).toHaveBeenCalledTimes(1);
  expect(api.replyToComment).toHaveBeenCalledTimes(2);
  expect(replies.progress(post)).toMatchObject({ sent: 1, confirmed: 1, review: 0 });
});

it.each([
  'Comment “arrow” and I’ll DM you the repo link.',
  'Make sure you’re following @github_trends, then comment “arrow” for the repo link and quickstart by DM. Check Message Requests if it doesn’t show up.',
])('matches a linked Sprint Reel and reads the live caption’s keyword: %s', async caption => {
  const publishedUrl = 'https://www.instagram.com/reel/Dfh45nARB-1/';
  vi.spyOn(api, 'reels').mockResolvedValue({ reels: [{ id: '789', permalink: 'https://www.instagram.com/github_trends/reel/Dfh45nARB-1/',
    timestamp: new Date(Date.now() - 1000).toISOString(), caption, media_product_type: 'REELS' }], after: undefined });
  replies = new InstagramCommentReplies(store, api, true, () => [
    { publishedUrl, guideUrl, repo: 'excalidraw/excalidraw' },
    { publishedUrl: 'https://www.instagram.com/reel/unowned/', guideUrl, repo: 'other/repo' },
  ] as SprintEpisode[]);
  await replies.tick();
  expect(api.comments).toHaveBeenCalledExactlyOnceWith('789', undefined, expect.any(AbortSignal));
  expect(api.sendPrivateReply).toHaveBeenCalledExactlyOnceWith('456', expect.stringContaining(`${repoUrl}\n${guideUrl}`), expect.any(AbortSignal));
});
