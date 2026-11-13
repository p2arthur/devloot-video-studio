import { z } from 'zod';
export const experimentSchema = z.object({
  pillar: z.string().trim().max(80), hookType: z.enum(['problem', 'question', 'demo', 'list', 'story', 'other']),
  experiment: z.string().trim().max(80), variant: z.string().trim().max(80),
  hypothesis: z.string().trim().max(500), cta: z.string().trim().max(160),
}).strict();
export type Experiment = z.infer<typeof experimentSchema>;
export const tiktokPostSchema = z.object({
  accountId: z.string().min(1).max(200), exportId: z.string().min(1).max(100), caption: z.string().trim().max(2200),
  scheduledAt: z.iso.datetime({ offset: true }).optional(), consent: z.literal(true), experiment: experimentSchema,
}).strict();
export type TikTokStatus = 'queued' | 'uploading' | 'processing' | 'inbox' | 'published' | 'failed' | 'uncertain' | 'cancelled';
export interface CreativeSnapshot {
  format?: string; openingHeadline?: string; visualCount?: number; sprintEpisodeId?: string; cta?: string;
  duration: number; inputHash: string; hook: string; narration: string; words: number;
  scriptProvider: string; scriptModel: string; voiceId: string; voiceModel: string;
  music: string; musicDb: number | null; brand: string; recipeVersion: number;
}
export interface TikTokPost {
  id: string; projectId: string; projectTitle: string; exportId: string; accountId: string;
  video: string; videoHash: string; caption: string; experiment: Experiment; creative: CreativeSnapshot;
  scheduledAt: string; createdAt: string; updatedAt: string; status: TikTokStatus; message: string;
  publishId?: string; videoIds: string[]; nextCheckAt: number; checkFailures: number;
}
export interface TikTokVideo { id: string; postId: string; publishedAt: string; duration: number; title: string; url?: string; lastSyncAt: number; }
const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const manualMetricsSchema = z.object({
  observedAt: z.iso.datetime({ offset: true }), views: count,
  likes: count.optional(), comments: count.optional(), shares: count.optional(), saves: count.optional(),
  avgWatchSeconds: z.number().min(0).max(86400).optional(), completionPct: z.number().min(0).max(100).optional(),
  retention3sPct: z.number().min(0).max(100).optional(), retention6sPct: z.number().min(0).max(100).optional(),
  followersGained: count.optional(), profileVisits: count.optional(), notes: z.string().trim().max(500),
}).strict();
export type ManualMetrics = z.infer<typeof manualMetricsSchema>;
export interface MetricSnapshot extends Omit<ManualMetrics, 'notes'> { id: string; videoId: string; source: 'api' | 'manual'; notes?: string; }
export interface TikTokConnection { configured: boolean; accountId: string; displayName?: string; verified?: boolean; autoRefresh: boolean; message: string; }
export interface TikTokOAuthSetup { available: boolean; redirectUri: string; scopes: string[]; }
export interface MetricRates { engagement: number | null; share: number | null; save: number | null; follow: number | null; watchRatio: number | null; }
export interface PerformanceRow { video: TikTokVideo; post: TikTokPost; snapshot: MetricSnapshot | null; manual: MetricSnapshot | null; rates: MetricRates; ageHours: number; }
export interface PerformanceGroup { name: string; videos: number; views: number; engagement: number | null; share: number | null; }
export interface PerformanceReport { window: 'latest' | '24h' | '7d'; rows: PerformanceRow[]; groups: PerformanceGroup[]; eligible: number; total: number; sync: { nextAt: number; lastAt: number; error: string | null }; }
