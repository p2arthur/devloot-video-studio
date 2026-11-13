import { describe, expect, it } from 'vitest';
import { alignmentFromWords } from '../../server/word-alignment';
import { captionsFromAlignment } from '../../server/timeline';

describe('local measured alignment', () => {
  it('preserves script punctuation and merges tokenizer pieces using measured boundaries', () => {
    const a = alignmentFromWords('OpenClaw works.\n\nTry it.', [
      { text: 'Open', start: 0.1, end: 0.3 }, { text: 'Claw', start: 0.3, end: 0.7 },
      { text: 'works.', start: 0.8, end: 1.2 }, { text: 'Try', start: 1.4, end: 1.6 }, { text: 'it.', start: 1.7, end: 2 },
    ], 2.1);
    expect(a.characters.join('')).toBe('OpenClaw works.\n\nTry it.');
    expect(captionsFromAlignment(a)[0].words?.[0]).toEqual({ text: 'OpenClaw', start: 0.1, end: 0.7 });
  });
  it('rejects changed, omitted, extra, and untimed speech instead of inventing captions', () => {
    for (const words of [[], [{ text: 'Hi.', start: 0, end: 1 }], [{ text: 'Hello.', start: 0, end: 0 }], [{ text: 'Hello.', start: 1, end: 3 }], [{ text: 'Hello.', start: 0, end: 1 }, { text: 'Extra.', start: 1, end: 2 }]]) {
      expect(() => alignmentFromWords('Hello.', words, 2)).toThrow();
    }
  });
});
