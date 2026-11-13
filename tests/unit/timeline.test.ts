import { describe, expect, it } from 'vitest';
import { captionsFromAlignment, captionHighlightFrames, readableCaptions, draftTimeline, sceneTimings, subtitles, voiceKey, inputHash, type Alignment } from '../../server/timeline';
import type { Project, Scene } from '../../shared/types';
const scenes: Scene[] = [
  { id: 'one', title: 'Hook', sectionId: 'intro', narration: 'Hello world.', evidence: '', motion: 'scroll' },
  { id: 'two', title: 'End', sectionId: 'intro', narration: 'Learn more.', evidence: '', motion: 'hold' },
];
const align = (text: string): Alignment => ({ characters: [...text], character_start_times_seconds: [...text].map((_,i) => i / 10), character_end_times_seconds: [...text].map((_,i) => (i+1) / 10) });
describe('audio-driven timeline', () => {
  it('invalidates the video but reuses paid narration when music or its volume changes', () => {
    const p = { scenes, repository: { commit: 'snapshot', sections: [] }, settings: { voiceId: 'voice-a', voiceModel: 'model-a' } } as unknown as Project;
    const music = { name: 'Music', audio: 'music/a.m4a', source: 'music/source.audio', hash: 'a', duration: 20 };
    const withMusic = { ...p, music, settings: { ...p.settings, music: { enabled: true, volumeDb: -18, ducking: true } } };
    const quieter = { ...withMusic, settings: { ...withMusic.settings, music: { enabled: true, volumeDb: -24, ducking: true } } };
    expect(voiceKey(p)).toBe(voiceKey(withMusic));
    expect(voiceKey(p)).toBe(voiceKey(quieter));
    expect(inputHash(p)).not.toBe(inputHash(withMusic));
    expect(inputHash(withMusic)).not.toBe(inputHash(quieter));
    expect(inputHash(withMusic)).not.toBe(inputHash({ ...withMusic, music: { ...music, hash: 'b' } }));
  });
  it('follows irregular speech timings and repeated words, leaving long pauses unhighlighted', () => {
    const alignment = { characters: [...'Go Go.'], character_start_times_seconds: [0.2,0.25,0.35,0.9,1.2,1.3], character_end_times_seconds: [0.25,0.35,0.5,1.2,1.3,1.4] };
    const [cue] = readableCaptions(captionsFromAlignment(alignment), 2);
    expect(cue.words).toEqual([{ text: 'Go', start: 0.2, end: 0.35 }, { text: 'Go.', start: 0.9, end: 1.4 }]);
    expect(captionHighlightFrames(cue)).toEqual([
      { start: 6, end: 11, activeWord: 0 },
      { start: 11, end: 27, activeWord: null },
      { start: 27, end: 42, activeWord: 1 },
      { start: 42, end: 47, activeWord: null },
    ]);
  });
  it('preserves word timing when short phrases are merged and does not mutate speech timings', () => {
    const cues = [
      { text: 'One', start: 0, end: 0.2, words: [{ text: 'One', start: 0, end: 0.2 }] },
      { text: 'two.', start: 0.25, end: 0.8, words: [{ text: 'two.', start: 0.25, end: 0.8 }] },
    ];
    const before = structuredClone(cues);
    const [merged] = readableCaptions(cues, 1);
    expect(merged.words).toEqual(cues.flatMap(c => c.words));
    expect(merged.text).toBe('One two.');
    expect(captionHighlightFrames(merged)[0]).toEqual({ start: 0, end: 8, activeWord: 0 });
    expect(cues).toEqual(before);
  });
  it('does not guess word timings for legacy narration', () => {
    expect(() => captionHighlightFrames({ text: 'One two.', start: 0, end: 1 })).toThrow('timestamps are missing');
  });
  it('keeps a short sentence ending with its own thought, not the next scene', () => {
    const cues = readableCaptions([
      { text: 'Give your code a', start: 0, end: 1.2 },
      { text: 'home.', start: 1.25, end: 1.55 },
      { text: 'Start with the CLI.', start: 1.6, end: 3 },
    ], 3);
    expect(cues.map(c => c.text)).toEqual(['Give your code a home.', 'Start with the CLI.']);
    expect(cues[0].end).toBe(1.6);
  });
  it('respects punctuation even for short sentences', () => {
    const cues = captionsFromAlignment(align('Try it. Build something.'));
    expect(cues[0].text).toBe('Try it.');
    expect(cues[1].text).toBe('Build something.');
  });
  it('does not create flashing one-word captions at every comma', () => {
    const cues = captionsFromAlignment(align('Tools, agents, and useful examples.'));
    expect(cues[0].text).toContain('Tools, agents,');
  });
  it('fills only brief gaps and keeps real speech pauses', () => {
    const cues = readableCaptions([{ text: 'Read this first', start: 0, end: 1.2 }, { text: 'Then this', start: 1.3, end: 2.4 }, { text: 'After a pause', start: 4, end: 5 }], 5);
    expect(cues[0].end).toBe(1.3);
    expect(cues[1].end).toBeLessThan(3);
    expect(cues[2].start).toBe(4);
  });
  it('uses the actual spoken timestamps and punctuation for caption boundaries', () => {
    const cues = captionsFromAlignment(align('Hello world. Learn more.'));
    expect(cues.map(({ words, ...cue }) => cue)).toEqual([{ text: 'Hello world.', start: 0, end: 1.2 }, { text: 'Learn more.', start: 1.3, end: 2.4 }]);
    expect(cues[0].words).toEqual([{ text: 'Hello', start: 0, end: 0.5 }, { text: 'world.', start: 0.6, end: 1.2 }]);
  });
  it('aligns scene boundaries to the actual input text', () => {
    expect(sceneTimings(scenes, 2.5, align('Hello world.\n\nLearn more.'))).toEqual([{ sceneId: 'one', start: 0, end: 1.4 }, { sceneId: 'two', start: 1.4, end: 2.5 }]);
  });
  it('creates a full-duration silent timeline and valid subtitle clocks', () => {
    const draft = draftTimeline(scenes, 40);
    expect(draft.timings[0].start).toBe(0);
    expect(draft.timings.at(-1)?.end).toBe(40);
    expect(subtitles([{ start: 59.9997, end: 61.25, text: 'A useful tool.' }], 'srt')).toContain('00:01:00,000 --> 00:01:01,250');
    expect(subtitles(draft.captions, 'vtt')).toMatch(/^WEBVTT/);
  });
  it('rejects incomplete timing responses', () => {
    expect(() => captionsFromAlignment({ characters: ['a'], character_start_times_seconds: [], character_end_times_seconds: [1] })).toThrow('incomplete');
  });
  it('invalidates speech only when voice inputs change', () => {
    const p = { scenes, settings: { voiceId: 'voice-a', voiceModel: 'model-a', accent: '#ffffff' } } as Project;
    expect(voiceKey(p)).toBe(voiceKey({ ...p, settings: { ...p.settings, accent: '#000000' } }));
    expect(voiceKey(p)).not.toBe(voiceKey({ ...p, scenes: [{ ...scenes[0], narration: 'A changed script.' }, scenes[1]] }));
  });
});

it('invalidates a rendered snapshot when its source content changes, without changing narration', () => {
  const p = { scenes, repository: { commit: 'snapshot', sections: [{ id: 'intro', html: '<p>17 contributors</p>' }] }, settings: { voiceId: 'voice-a', voiceModel: 'model-a' } } as Project;
  const changed = { ...p, repository: { ...p.repository, sections: [{ ...p.repository.sections[0], html: '<p>18 contributors</p>' }] } };
  expect(inputHash(p)).not.toBe(inputHash(changed));
  expect(voiceKey(p)).toBe(voiceKey(changed));
});
