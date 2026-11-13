import { ensureQuickGuide } from './quick-guide';
import { generateBlog } from './blog';
import { randomUUID } from 'node:crypto';
import { busy, project, saveJob, saveProject } from './store';
import { generateScript, generateVoice } from './providers';
import { captureProject, renderProject } from './render';
import { generateFullVideo } from './production';
import type { Job } from '../shared/types';
import { motionProjectId, type MotionCandidate, type MotionRequest } from '../shared/motion';
type PendingJob = { job: Job; motion?: { candidate: MotionCandidate; request: MotionRequest } };
const pending: PendingJob[] = [];
let running = false;
export function enqueue(projectId: string, kind: Exclude<Job['kind'], 'motion'>) {
  project(projectId);
  return queue(projectId, kind);
}
export function enqueueMotion(candidate: MotionCandidate, request: MotionRequest) {
  return queue(motionProjectId(candidate.id), 'motion', { candidate, request });
}
function queue(projectId: string, kind: Job['kind'], motion?: PendingJob['motion']) {
  if (busy(projectId)) throw Object.assign(new Error('This project already has a queued or running job.'), { statusCode: 409 });
  const job: Job = { id: randomUUID(), projectId, kind, status: 'queued', progress: 0, message: 'Waiting for the local worker', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  if (motion) job.motionStyle = motion.request.style;
  saveJob(job); pending.push({ job, motion }); void drain(); return job;
}
async function drain() {
  if (running) return;
  running = true;
  try {
    while (pending.length) {
      const { job, motion } = pending.shift()!;
      const progress = (value: number, message: string) => { job.progress = value; job.message = message; saveJob(job); };
      job.status = 'running'; progress(3, `Starting ${job.kind}`);
      try {
        if (job.kind === 'motion') {
          const { renderMotionReel } = await import('./motion-render');
          job.motionExport = await renderMotionReel(motion!.candidate, motion!.request, job.id, progress);
          job.status = 'done'; progress(100, 'Motion reel ready');
          continue;
        }
        let p = project(job.projectId);
        if (job.kind === 'blog' || job.kind === 'full-blog') {
          if (job.kind === 'full-blog') { p = await generateFullVideo(p, (v,m) => progress(Math.round(v*.65),m), saveProject); saveProject(p); }
          const article = await generateBlog(p, (v,m) => progress(job.kind === 'full-blog' ? 65 + Math.round(v*.35) : v,m));
          p.blogs = [article,...(p.blogs || []).filter(b => b.id !== article.id)];
        }
        else if (job.kind === 'guide') p = await ensureQuickGuide(p, progress);
        else if (job.kind === 'full') p = await generateFullVideo(p, progress, saveProject);
        else if (job.kind === 'script') { progress(10, 'Writing a script from repository evidence'); p = await generateScript(p, message => progress(15, message)); }
        else if (job.kind === 'capture') p = await captureProject(p, progress);
        else if (job.kind === 'voice') { progress(15, 'Generating or retrieving cached narration'); p.voice = await generateVoice(p, message => progress(30, message)); }
        else {
          if (job.kind === 'final' || job.kind === 'tiktok') { p = await ensureQuickGuide(p, (_v,m)=>progress(10,m)); saveProject(p); }
          const renderInput = job.kind === 'tiktok' ? structuredClone(p) : p;
          if (job.kind === 'tiktok') renderInput.settings.brand = '';
          const artifact = await renderProject(renderInput, job.kind === 'tiktok' ? 'final' : job.kind, progress);
          if (job.kind === 'tiktok') { artifact.target = 'tiktok'; p.captures = renderInput.captures; p.music = renderInput.music; }
          const existing = p.exports.findIndex(e => e.id === artifact.id);
          if (existing >= 0) p.exports[existing] = { ...p.exports[existing], ...artifact };
          else p.exports.unshift(artifact);
        }
        saveProject(p); job.status = 'done'; progress(100, `${job.kind === 'guide' ? 'Quick guide draft' : job.kind === 'blog' ? 'Article draft' : job.kind === 'full-blog' ? 'Video, quick guide, and article draft' : job.kind === 'voice' ? 'Narration' : job.kind === 'script' ? 'Script' : job.kind === 'capture' ? 'Captures' : job.kind === 'full' ? 'Video and quick guide' : 'Video'} ready`);
      } catch (error) {
        job.status = 'failed'; progress(job.progress, error instanceof Error ? error.message : 'Job failed');
      }
    }
  } finally { running = false; }
}
