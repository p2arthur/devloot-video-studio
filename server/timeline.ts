import { endsWithFollowCta, followBanner } from '../shared/script';
import { videoFrameSvg } from '../shared/video-frame';
import { voiceFingerprint } from '../shared/voice';
import { captureSections, repositoryOpening } from './capture-sources';
import { createHash } from 'node:crypto';
import type { Caption, Project, Scene, SceneTiming, WordTiming } from '../shared/types';
export const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const narration = (scenes: Scene[]) => scenes.map(s => s.narration.trim()).join('\n\n');
export const voiceKey = (p: Pick<Project, 'scenes' | 'settings'>) => hash(voiceFingerprint(p));
export const inputHash = (p: Project) => hash({ rendererVersion: 22, followBanner: endsWithFollowCta(p.scenes.at(-1)?.narration ?? '') ? followBanner : undefined, frame: videoFrameSvg, revision: p.repository.commit, repoOpening: repositoryOpening(p.repository), sourceContent: p.scenes.map(scene => p.repository.sections.some(s => s.id === scene.sectionId) ? captureSections(p.repository, scene.sectionId).map(s => s.html) : []), scenes: p.scenes, opening: p.creativeBrief?.hooks[p.creativeBrief.selectedHook]?.headline, visuals: p.visuals || null, settings: p.settings, music: p.music || null });
const endsSentence = (text: string) => /[.!?]["')\]]?$/.test(text);
export interface Alignment { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[]; }
export function captionsFromAlignment(a: Alignment): Caption[] {
  if (!a.characters.length || a.characters.length !== a.character_start_times_seconds.length || a.characters.length !== a.character_end_times_seconds.length) throw new Error('Speech provider returned incomplete timestamps.');
  const words: WordTiming[] = [];
  let text = '', start = 0, end = 0;
  for (let i = 0; i < a.characters.length; i++) {
    const c = a.characters[i];
    const from = a.character_start_times_seconds[i], to = a.character_end_times_seconds[i];
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to < from || (i > 0 && from < a.character_start_times_seconds[i - 1])) throw new Error('Speech provider returned invalid timestamps.');
    if (/\s/.test(c)) { if (text) words.push({ text, start, end }); text = ''; }
    else { if (!text) start = a.character_start_times_seconds[i]; text += c; end = a.character_end_times_seconds[i]; }
  }
  if (text) words.push({ text, start, end });
  const cues: Caption[] = [];
  for (let i = 0; i < words.length;) {
    const group: WordTiming[] = [];
    while (i < words.length && group.length < 5) {
      const word = words[i];
      if (group.length && (group.map(w => w.text).join(' ').length + 1 + word.text.length > 32 || word.start - group.at(-1)!.end > 0.6)) break;
      group.push(word); i++;
      if (endsSentence(word.text)) break;
    }
    cues.push({ text: group.map(w => w.text).join(' '), start: group[0].start, end: Math.max(group[0].start + 0.1, group.at(-1)!.end), words: group });
  }
  return cues;
}
/** Keep short natural pauses readable, without shifting the onset of speech. */
export function readableCaptions(cues: Caption[], duration: number): Caption[] {
  const result: Caption[] = [];
  for (let i = 0; i < cues.length; i++) {
    let cue = { ...cues[i] };
    const previous = result.at(-1);
    // Attach a short sentence ending to its own sentence, never the next thought.
    if (previous && cue.end - cue.start < 0.75 && !endsSentence(previous.text) && cue.start - previous.end < 0.25 && `${previous.text} ${cue.text}`.length <= 40) {
      previous.text += ` ${cue.text}`;
      previous.end = cue.end;
      previous.words = previous.words && cue.words ? [...previous.words, ...cue.words] : undefined;
      continue;
    }
    const next = cues[i + 1];
    if (next && !endsSentence(cue.text) && cue.end - cue.start < 0.75 && next.start - cue.end < 0.25 && `${cue.text} ${next.text}`.length <= 40) {
      cue = { start: cue.start, end: next.end, text: `${cue.text} ${next.text}`, words: cue.words && next.words ? [...cue.words, ...next.words] : undefined }; i++;
    }
    result.push(cue);
  }
  for (const [i, cue] of result.entries()) {
    const after = result[i + 1];
    if (after && after.start - cue.end <= 0.22) cue.end = after.start;
    else cue.end = Math.min(duration, after?.start ?? duration, cue.end + 0.16);
  }
  return result;
}

/** Frame intervals use the spoken word onsets; long pauses have no highlighted word. */
export function captionHighlightFrames(cue: Caption, fps = 30) {
  if (!cue.words?.length || cue.words.map(w => w.text).join(' ') !== cue.text) throw new Error('Caption word timestamps are missing or do not match the phrase. Restore the saved speech alignment before rendering.');
  const start = Math.round(cue.start * fps), end = Math.max(start + 1, Math.round(cue.end * fps));
  const words = cue.words.map((word, i) => {
    const next = cue.words![i + 1];
    const until = next && next.start - word.end <= 0.22 ? next.start : word.end;
    return { start: Math.max(start, Math.round(word.start * fps)), end: Math.min(end, Math.round(until * fps)) };
  });
  const boundaries = [...new Set([start, end, ...words.flatMap(w => [w.start, w.end]).filter(t => t > start && t < end)])].sort((a, b) => a - b);
  const frames: { start: number; end: number; activeWord: number | null }[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const from = boundaries[i], until = boundaries[i + 1];
    const index = words.findIndex(w => w.start <= from && from < w.end);
    const activeWord = index < 0 ? null : index;
    const previous = frames.at(-1);
    if (previous && previous.activeWord === activeWord) previous.end = until;
    else frames.push({ start: from, end: until, activeWord });
  }
  return frames;
}
export function sceneTimings(scenes: Scene[], duration: number, alignment?: Alignment): SceneTiming[] {
  const text = narration(scenes);
  const exact = alignment?.characters.join('') === text;
  let offset = 0;
  const starts = scenes.map(scene => {
    const time = exact ? alignment!.character_start_times_seconds[offset] : duration * offset / [...text].length;
    offset += [...scene.narration.trim()].length + 2;
    return time || 0;
  });
  return scenes.map((scene, i) => ({ sceneId: scene.id, start: i === 0 ? 0 : starts[i], end: starts[i + 1] ?? duration }));
}
export function draftTimeline(scenes: Scene[], duration: number) {
  const text = narration(scenes);
  const chars = [...text];
  const alignment = { characters: chars, character_start_times_seconds: chars.map((_, i) => i * duration / chars.length), character_end_times_seconds: chars.map((_, i) => (i + 1) * duration / chars.length) };
  return { captions: readableCaptions(captionsFromAlignment(alignment), duration), timings: sceneTimings(scenes, duration, alignment) };
}
function stamp(seconds: number, separator: string) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  return `${String(Math.floor(ms / 3600000)).padStart(2,'0')}:${String(Math.floor(ms / 60000) % 60).padStart(2,'0')}:${String(Math.floor(ms / 1000) % 60).padStart(2,'0')}${separator}${String(ms % 1000).padStart(3,'0')}`;
}
export function subtitles(cues: Caption[], format: 'srt' | 'vtt') {
  return (format === 'vtt' ? 'WEBVTT\n\n' : '') + cues.map((c, i) => `${format === 'srt' ? `${i + 1}\n` : ''}${stamp(c.start, format === 'srt' ? ',' : '.')} --> ${stamp(c.end, format === 'srt' ? ',' : '.')}\n${c.text.replace(/-->/g, '→')}\n`).join('\n');
}
