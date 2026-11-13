import type { MetricSnapshot, MetricRates } from './tiktok';
const percent = (count: number | undefined, views: number) => count === undefined || views <= 0 ? null : count / views * 100;
export function metricRates(s: MetricSnapshot | null, duration: number): MetricRates {
  return {
    engagement: s && s.likes !== undefined && s.comments !== undefined && s.shares !== undefined ? percent(s.likes + s.comments + s.shares, s.views) : null,
    share: s ? percent(s.shares, s.views) : null, save: s ? percent(s.saves, s.views) : null, follow: s ? percent(s.followersGained, s.views) : null,
    watchRatio: s?.avgWatchSeconds !== undefined && duration > 0 ? s.avgWatchSeconds / duration * 100 : null,
  };
}
