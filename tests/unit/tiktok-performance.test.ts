import { expect, it } from 'vitest';
import { performanceReport } from '../../server/tiktok-performance';
import { metricRates } from '../../shared/tiktok-metrics';
import type { MetricSnapshot, TikTokPost, TikTokVideo } from '../../shared/tiktok';
const start = Date.parse('2026-11-01T00:00:00Z'), HOUR = 3600_000;
const post = { id: 'post', experiment: { hookType: 'question', pillar: 'Tools', experiment: 'hook-test', variant: 'A' }, creative: { duration: 60, voiceId: 'voice', music: 'Track', scriptProvider: 'manual' } } as TikTokPost;
const video: TikTokVideo = { id: 'video', postId: 'post', publishedAt: new Date(start).toISOString(), duration: 60, title: 'Video', lastSyncAt: 0 };
const point = (hours: number, views: number): MetricSnapshot => ({ id: String(hours), videoId: 'video', source: 'api', observedAt: new Date(start + hours * HOUR).toISOString(), views, likes: 10, comments: 2, shares: 3 });
const sync = { nextAt: 0, lastAt: 0, error: null };
it('compares actual snapshots closest to a fixed post age and never backfills missing windows', () => {
  const snapshots = [point(2, 10), point(23, 100), point(26, 150), point(168, 500)];
  const day = performanceReport([post], [video], snapshots, '24h', 'hook', sync, start + 200 * HOUR);
  expect(day.rows[0].snapshot?.views).toBe(100);
  expect(day.groups[0]).toMatchObject({ name: 'question', engagement: 15, share: 3, videos: 1 });
  expect(performanceReport([post], [video], [point(2, 10)], '24h', 'hook', sync, start + 200 * HOUR).eligible).toBe(0);
  expect(performanceReport([post], [video], snapshots, '7d', 'hook', sync, start + 200 * HOUR).rows[0].snapshot?.views).toBe(500);
});
it('separates manual retention observations from API ranking and uses each observation denominator', () => {
  const manual = { ...point(25, 200), source: 'manual' as const, avgWatchSeconds: 42, completionPct: 50, saves: 20, followersGained: 4 };
  const report = performanceReport([post], [video], [point(24, 100), manual], 'latest', 'hook', sync, start + 26 * HOUR);
  expect(report.rows[0].snapshot?.views).toBe(100);
  expect(metricRates(report.rows[0].manual, 60)).toMatchObject({ save: 10, follow: 2, watchRatio: 70 });
});
it('represents zero denominators and missing metrics as unknown, not zero percent', () => {
  expect(metricRates(point(24, 0), 60).engagement).toBeNull();
  expect(metricRates({ ...point(24, 100), shares: undefined }, 60).engagement).toBeNull();
  expect(metricRates(null, 0)).toEqual({ engagement: null, share: null, save: null, follow: null, watchRatio: null });
});
it('weights group rates by views, not by averaging percentages', () => {
  const second = { ...video, id: 'second' };
  const points = [point(24, 100), { ...point(24, 900), id: 's2', videoId: 'second', shares: 0, likes: 0, comments: 0 }];
  const report = performanceReport([post], [video, second], points, '24h', 'hook', sync, start + 30 * HOUR);
  expect(report.groups[0]).toMatchObject({ views: 1000, engagement: 1.5, share: 0.3 });
});
