import { z } from 'zod';
import { instagramFollowCta, isFollowCta, repoLinkCtaEnding, repoLinkKeyword, repositoryCommentKeyword, tiktokBioCta, withInstagramGuideCaption } from './script';

export const sprintPlatformSchema = z.enum(['tiktok', 'instagram']);
export type SprintPlatform = z.infer<typeof sprintPlatformSchema>;
export const sprintPlatformName = { tiktok: 'TikTok', instagram: 'Instagram' };
export const vancouverOffset = '-07:00';
export const vancouverTimeZone = 'Etc/GMT+7'; // Vancouver uses UTC−7 year-round from November 2026.
const tiktokVideoUrl = z.string().url().regex(/^https:\/\/(?:www\.)?tiktok\.com\/@[^/]+\/video\/\d+(?:\?.*)?$/);
const instagramReelUrl = z.string().url().regex(/^https:\/\/(?:www\.)?instagram\.com\/reel\/[\w-]+\/?(?:\?.*)?$/);
export const publishedGuideUrlSchema = z.string().url().regex(/^https:\/\/devloot\.xyz\/blog\/[a-z0-9-]+\/$/);
const postingTimeSchema = z.union([z.literal(''), z.iso.datetime({ offset: true })]);
const observationTimeSchema = z.iso.datetime({ offset: true }).transform(value => new Date(value).toISOString());
export const instagramObservationSchema = z.object({
  publishedAt: observationTimeSchema,
  observedAt: observationTimeSchema,
  reach: z.number().int().nonnegative(),
  follows: z.number().int().nonnegative(),
  followPrompt: z.enum(['yes', 'no', 'unknown']),
}).strict().refine(row => row.observedAt >= row.publishedAt, 'Observation must be at or after publication.');
export type InstagramObservation = z.infer<typeof instagramObservationSchema>;
export const followsPerThousand = ({ reach, follows }: InstagramObservation) => reach ? follows * 1000 / reach : null;

export const hookSchema = z.object({ line: z.string().trim().min(1).max(160), headline: z.string().trim().min(1).max(70), visual: z.string().max(500) });
export const creativeBriefSchema = z.object({
  sprintId: z.string(), episodeId: z.string(), angle: z.string().max(500), format: z.string().max(80),
  hooks: z.array(hookSchema).length(3), selectedHook: z.number().int().min(0).max(2),
  cta: z.string().trim().min(1).max(160), caption: z.string().max(2200),
  proof: z.string().max(800), caveat: z.string().max(800), plannedAt: postingTimeSchema,
});
export type CreativeBrief = z.infer<typeof creativeBriefSchema>;
export const reviewSchema = z.object({ claims: z.boolean(), opening: z.boolean(), visuals: z.boolean(), audio: z.boolean(), captions: z.boolean() });
export type EpisodeReview = z.infer<typeof reviewSchema>;
export interface SprintEpisode {
  id: string; number: number; repo: string; title: string; pillar: string; format: string;
  plannedAt: string; angle: string; hooks: z.infer<typeof hookSchema>[]; selectedHook: number;
  proof: string; caveat: string; cta: string; caption: string;
  source: { url: string; commit: string; checkedAt: string; license: string | null; excerpt: string };
  projectId?: string; review: EpisodeReview; notes: string; publishedUrl: string;
  reviewFingerprint?: string; scheduledUrl?: string; guideUrl?: string;
  instagramObservations?: InstagramObservation[];
}
export interface Sprint { id: string; title: string; timezone: string; audience: string; revision: number; episodes: SprintEpisode[]; }
export const episodeUpdateSchema = z.object({
  cta: z.string().trim().min(1).max(160).optional(), caption: z.string().max(2200).optional(),
  revision: z.number().int().nonnegative(), plannedAt: postingTimeSchema.optional(),
  selectedHook: z.number().int().min(0).max(2).optional(), review: reviewSchema.optional(),
  notes: z.string().max(3000).optional(),
  publishedUrl: z.union([z.literal(''), tiktokVideoUrl, instagramReelUrl]).optional(),
  scheduledUrl: z.union([z.literal(''), tiktokVideoUrl]).optional(),
  guideUrl: z.union([z.literal(''), publishedGuideUrlSchema]).optional(),
}).strict();

/** Apply the caption default while the Instagram episode is still a brief. */
export function withInstagramEpisodeDefaults(episode: SprintEpisode): SprintEpisode {
  if (episode.projectId || episode.publishedUrl) return episode;
  const invitation = repoLinkCtaEnding.exec(episode.cta);
  const previousKeyword = invitation?.index === 0 ? invitation[1].toLowerCase() : undefined;
  if (!previousKeyword && !isFollowCta(episode.cta)) return episode;
  const keyword = repoLinkKeyword(episode.caption) || previousKeyword
    || repositoryCommentKeyword({ name: episode.repo.split('/')[1], description: '', sections: [] });
  return { ...episode, cta: previousKeyword ? instagramFollowCta : episode.cta, caption: withInstagramGuideCaption(episode.caption, keyword) };
}

export function platformSprintSeed(seed: Sprint, platform: SprintPlatform): Sprint {
  const sprint = structuredClone(seed);
  sprint.title = `Sprint 1 · ${sprintPlatformName[platform]}`;
  if (platform === 'instagram') {
    sprint.id = 'sprint-1-instagram';
    sprint.episodes = sprint.episodes.map(withInstagramEpisodeDefaults);
    return sprint;
  }
  for (const episode of sprint.episodes) {
    episode.cta = tiktokBioCta;
    const [intro, tags] = episode.caption.split(/\r?\n|\\n/);
    episode.caption = [intro, tiktokBioCta, tags].filter(Boolean).join('\n\n');
    if (episode.number <= 4) episode.plannedAt = episode.plannedAt.replace('2026-11-11', '2026-11-09');
  }
  return sprint;
}
export function matchesSprintPlatform(url: string, platform: SprintPlatform) {
  return !url || (platform === 'tiktok' ? tiktokVideoUrl : instagramReelUrl).safeParse(url).success;
}
export function episodeBrief(e: SprintEpisode, sprintId = 'sprint-1'): CreativeBrief {
  return { sprintId, episodeId: e.id, angle: e.angle, format: e.format, hooks: e.hooks,
    selectedHook: e.selectedHook, cta: e.cta, caption: e.caption, proof: e.proof, caveat: e.caveat, plannedAt: e.plannedAt };
}
export const formatLabels: Record<string, string> = { result: 'Result first', workflow: 'Workflow problem', capability: 'Unexpected capability', fit: 'Useful, with a catch' };
export function episodeStatus(e: SprintEpisode, readyExport: boolean) {
  if (e.publishedUrl) return 'Published';
  if (e.scheduledUrl) return 'Scheduled';
  if (readyExport && Object.values(e.review).every(Boolean)) return 'Ready to post';
  return e.projectId ? 'In production' : 'Brief ready';
}

const escapeIcs = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
// Fold by UTF-8 bytes, including the continuation space (RFC 5545).
function foldIcs(line: string) {
  const parts: string[] = []; let part = ''; let bytes = 0;
  for (const character of line) {
    const size = new TextEncoder().encode(character).length;
    if (bytes + size > 75) { parts.push(part); part = ' '; bytes = 1; }
    part += character; bytes += size;
  }
  parts.push(part); return parts.join('\r\n');
}
export function sprintCalendar(sprint: Sprint, now = new Date().toISOString()) {
  const platform = sprint.id.endsWith('-instagram') ? 'Instagram' : 'TikTok';
  const scheduledEpisodes = sprint.episodes.filter(episode => episode.plannedAt);
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DevLoot//Video Studio//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',`X-WR-CALNAME:${escapeIcs(sprint.title)}`];
  for (const episode of scheduledEpisodes) {
    for (const [kind, offset, duration, title] of [['post',0,20,`${platform} ${episode.number}: ${episode.title}`],['review24',24,15,`24h metrics: ${episode.title}`],['review7d',168,15,`7d metrics: ${episode.title}`]] as const) {
      const start = new Date(Date.parse(episode.plannedAt) + offset * 3600000);
      const review = platform === 'Instagram' ? 'Record Reel reach and follows from the same Insights snapshot.' : 'Record video-level metrics with their observation time and matching views.';
      lines.push('BEGIN:VEVENT',`UID:${sprint.id}-${episode.id}-${kind}@devloot.local`,`DTSTAMP:${stamp(now)}`,`DTSTART:${stamp(start.toISOString())}`,`DTEND:${stamp(new Date(+start + duration * 60000).toISOString())}`,`SUMMARY:${escapeIcs(title)}`,`DESCRIPTION:${escapeIcs(kind === 'post' ? `${platform} posting time. This calendar entry does not schedule a post. ${episode.repo}\n${episode.angle}\n${episode.caption}` : review + ' These review times are based on the plan. Use actual publication time if it changes.')}`,'END:VEVENT');
    }
  }
  // Operational blocks are calendar entries, not app reminders or auto-publishing jobs.
  const dates = [...new Set(scheduledEpisodes.map(e => new Intl.DateTimeFormat('en-CA', { timeZone: vancouverTimeZone, year:'numeric',month:'2-digit',day:'2-digit' }).format(new Date(e.plannedAt))))];
  for (const date of dates) for (const [hour,title,description] of [
    ['08:30','Review today’s four videos','Check final exports, claims, visuals, sound, captions, and upload access.'],
    ['18:30','Sprint daily review','Record observations at comparable post ages. Answer useful questions and prepare tomorrow’s four videos.'],
  ]) {
    const start = new Date(`${date}T${hour}:00${vancouverOffset}`);
    lines.push('BEGIN:VEVENT',`UID:${sprint.id}-${date}-${hour.replace(':','')}@devloot.local`,`DTSTAMP:${stamp(now)}`,`DTSTART:${stamp(start.toISOString())}`,`DTEND:${stamp(new Date(+start+30*60000).toISOString())}`,`SUMMARY:${escapeIcs(title)}`,`DESCRIPTION:${escapeIcs(description)}`,'END:VEVENT');
  }
  lines.push('END:VCALENDAR'); return lines.map(foldIcs).join('\r\n') + '\r\n';
}
