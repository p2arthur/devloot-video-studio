import { upgradeRepoLinkCta } from '../shared/script';
import { ensureQuickGuide } from './quick-guide';
import { generateScript, generateVoice } from './providers';
import { captureProject, renderProject } from './render';
import type { Project } from '../shared/types';

/** Persist each completed stage so retries reuse scripts and paid narration. */
export async function generateFullVideo(
  p: Project,
  progress: (value: number, message: string) => void,
  checkpoint: (project: Project) => Project,
) {
  if (p.scriptOrigin.startsWith('README excerpts') && p.settings.provider !== 'manual') {
    progress(5, 'Writing the script and planning scenes');
    p = await generateScript(p, message => progress(8, message));
    p = checkpoint(p);
  }
  const closing=p.scenes.at(-1);
  if (closing?.narration) closing.narration=upgradeRepoLinkCta(closing.narration);
  p = await ensureQuickGuide(p, (_value,message) => progress(12,message));
  p = checkpoint(p);
  progress(15, 'Capturing the repository views');
  p = await captureProject(p, (_value, message) => progress(20, message));
  p = checkpoint(p);
  progress(30, 'Generating or reusing narration and word timings');
  p.voice = await generateVoice(p, message => progress(32, message));
  p = checkpoint(p);
  progress(40, 'Rendering the video with synchronized subtitles');
  const artifact = await renderProject(p, 'final', (value, message) => progress(40 + Math.round(value * 0.59), message));
  if (!p.exports.some(e => e.id === artifact.id)) p.exports.unshift(artifact);
  return p;
}
