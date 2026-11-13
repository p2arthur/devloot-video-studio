import { expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import seed from '../../server/sprint-seed.json';
import { episodeBrief, creativeBriefSchema, platformSprintSeed, sprintCalendar, type Sprint } from '../../shared/sprint';
import { SprintStore } from '../../server/sprint-store';
import { manualMetricsSchema } from '../../shared/tiktok';
import { instagramFollowCta, repoLinkKeyword } from '../../shared/script';

it('plans 20 unique repos across five Pacific days with four slots and four formats each', () => {
  const episodes = seed.episodes;
  expect(new Set(episodes.map(e => e.repo)).size).toBe(20);
  for (let day = 11; day <= 15; day++) {
    const daily = episodes.filter(e => e.plannedAt.startsWith(`2026-11-${day}`));
    expect(daily).toHaveLength(4);
    expect(daily.map(e => e.plannedAt.slice(11,16)).sort()).toEqual(['09:00','12:00','15:00','18:00']);
    expect(new Set(daily.map(e => e.format)).size).toBe(4);
    expect(daily.every(e => e.plannedAt.endsWith('-07:00'))).toBe(true);
  }
  for (const e of episodes) {
    expect(e.source.commit).toMatch(/^[a-f0-9]{40}$/);
    expect(creativeBriefSchema.safeParse(episodeBrief(e)).success).toBe(true);
  }
});
it('exports UTC posting and review times with escaped, byte-folded calendar lines', () => {
  const sprint = structuredClone(seed) as Sprint;
  sprint.episodes[0].title = 'A comma, semicolon; and an emoji 🧪'.repeat(5);
  const calendar = sprintCalendar(sprint, '2026-11-08T20:00:00Z');
  expect(calendar).toContain('DTSTART:20261111T160000Z');
  expect(calendar).toContain('DTSTART:20261112T160000Z');
  expect(calendar).toContain('DTSTART:20261118T160000Z');
  expect(calendar).toContain('comma\\, semicolon\\;');
  expect(calendar.split('\r\n').every(line => Buffer.byteLength(line) <= 75)).toBe(true);
  const ids = [...calendar.matchAll(/UID:(.*)/g)].map(m => m[1]);
  expect(new Set(ids).size).toBe(ids.length);
});
it('keeps edits across reopening and rejects stale saves', () => {
  const dir = mkdtempSync(path.join(tmpdir(),'sprint-test-'));
  const file = path.join(dir,'test.sqlite');
  const store = new SprintStore(file, seed as Sprint);
  try {
    const sprint = store.get(); sprint.episodes[0].notes = 'Reviewed opening';
    store.save(sprint,0);
    expect(() => store.save(sprint,0)).toThrow('another window');
    const reopened = new SprintStore(file,seed as Sprint);
    expect(reopened.get().episodes[0].notes).toBe('Reviewed opening');
    reopened.close();
  } finally { store.close(); rmSync(dir,{recursive:true,force:true}); }
});
it('keeps unavailable retention unknown and rejects impossible percentages', () => {
  const base = { observedAt:'2026-11-12T17:00:00Z',views:100,notes:'' };
  expect(manualMetricsSchema.parse(base).retention3sPct).toBeUndefined();
  expect(manualMetricsSchema.safeParse({...base,retention3sPct:101}).success).toBe(false);
  expect(manualMetricsSchema.parse({...base,retention3sPct:0,retention6sPct:0}).retention3sPct).toBe(0);
});

it('keeps TikTok and Instagram briefs and revisions independent', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'sprint-platforms-'));
  const file = path.join(dir, 'test.sqlite');
  const tiktok = new SprintStore(file, platformSprintSeed(seed as Sprint, 'tiktok'));
  const instagram = new SprintStore(file, platformSprintSeed(seed as Sprint, 'instagram'));
  try {
    const launch = tiktok.get();
    const instagramBrief = instagram.get().episodes[0];
    expect(launch.episodes[0].plannedAt).toBe('2026-11-09T09:00:00-07:00');
    expect(launch.episodes[0].cta).toContain('in my bio');
    expect(launch.episodes[0].caption).toContain('in my bio.\n\n#DeveloperTools');
    expect(instagramBrief.cta).toBe(instagramFollowCta);
    expect(repoLinkKeyword(instagramBrief.caption)).toBe(repoLinkKeyword(seed.episodes[0].cta));
    launch.episodes[0].notes = 'Scheduled in TikTok Studio';
    tiktok.save(launch, 0);
    expect(instagram.get().revision).toBe(0);
    expect(instagram.get().episodes[0]).toEqual(instagramBrief);
    expect(tiktok.get().episodes[0].notes).toBe('Scheduled in TikTok Studio');
  } finally {
    instagram.close();
    tiktok.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
