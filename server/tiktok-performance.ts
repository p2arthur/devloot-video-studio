import type { MetricSnapshot, PerformanceReport, TikTokPost, TikTokVideo, PerformanceGroup } from '../shared/tiktok';
const HOUR = 3600_000;
import { metricRates } from '../shared/tiktok-metrics';
const percent = (count: number | undefined, views: number) => count === undefined || views <= 0 ? null : count / views * 100;
export function performanceReport(posts: TikTokPost[], videos: TikTokVideo[], snapshots: MetricSnapshot[], window: PerformanceReport['window'], groupBy: string, sync: PerformanceReport['sync'], now = Date.now()): PerformanceReport {
  const rows = videos.flatMap(video => {
    const post = posts.find(p => p.id === video.postId);
    if (!post) return [];
    const history = snapshots.filter(s => s.videoId === video.id && Date.parse(s.observedAt) <= now);
    const api = history.filter(s => s.source === 'api');
    const target = window === '24h' ? 24 : 168;
    const tolerance = window === '24h' ? 6 : 12;
    const ageHours = (now - Date.parse(video.publishedAt)) / HOUR;
    const distance = (s: MetricSnapshot) => Math.abs((Date.parse(s.observedAt) - Date.parse(video.publishedAt)) / HOUR - target);
    const eligible = window === 'latest' ? api : api.filter(s => distance(s) <= tolerance);
    const snapshot = [...eligible].sort((a, b) => window === 'latest' ? b.observedAt.localeCompare(a.observedAt) : distance(a) - distance(b))[0] || null;
    const manual = history.filter(s => s.source === 'manual').sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0] || null;
    return [{ video, post, snapshot, manual, rates: metricRates(snapshot, video.duration), ageHours }];
  }).sort((a, b) => (b.snapshot?.views ?? -1) - (a.snapshot?.views ?? -1));
  const buckets = new Map<string, typeof rows>();
  for (const row of rows.filter(r => r.snapshot)) {
    const creative = row.post.creative, experiment = row.post.experiment;
    const key = groupBy === 'format' ? creative.format || 'Unrecorded format' : groupBy === 'visuals' ? creative.visualCount === undefined ? 'Unrecorded visuals' : creative.visualCount > 0 ? 'Demo / image scenes' : 'README scenes' : groupBy === 'pillar' ? experiment.pillar : groupBy === 'music' ? creative.music : groupBy === 'voice' ? creative.voiceId : groupBy === 'model' ? `${creative.scriptProvider} / ${creative.scriptModel || 'manual'}` : groupBy === 'variant' ? `${experiment.experiment || 'Unassigned'} / ${experiment.variant || 'Unassigned'}` : groupBy === 'duration' ? `${Math.floor(creative.duration / 15) * 15}–${Math.floor(creative.duration / 15) * 15 + 14}s` : experiment.hookType;
    buckets.set(key || 'Unassigned', [...(buckets.get(key || 'Unassigned') || []), row]);
  }
  const groups: PerformanceGroup[] = [...buckets].map(([name, items]) => {
    const views = items.reduce((sum, row) => sum + row.snapshot!.views, 0);
    const engagement = items.reduce((sum, row) => sum + row.snapshot!.likes! + row.snapshot!.comments! + row.snapshot!.shares!, 0);
    const shares = items.reduce((sum, row) => sum + row.snapshot!.shares!, 0);
    return { name, videos: items.length, views, engagement: percent(engagement, views), share: percent(shares, views) };
  }).sort((a, b) => (b.share ?? -1) - (a.share ?? -1));
  return { window, rows, groups, eligible: rows.filter(r => r.snapshot).length, total: rows.length, sync };
}
