import type { WordTiming } from '../shared/types';
import type { Alignment } from './timeline';

/** Adapt measured word boundaries to the existing caption contract.
 * Characters within a word share its measured interval; no estimated timing.
 * Split tokenizer pieces may merge, but missing/changed words fail closed.
 */
export function alignmentFromWords(text: string, words: WordTiming[], duration: number): Alignment {
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid audio duration.');
  let previous = 0;
  for (const word of words) {
    if (!word.text.trim() || !Number.isFinite(word.start) || !Number.isFinite(word.end) || word.start < previous || word.end < word.start || word.end > duration + 0.05) throw new Error('Invalid measured word timestamps.');
    previous = word.start;
  }
  const a: Alignment = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
  let index = 0, lastEnd = 0;
  for (const piece of text.match(/\s+|\S+/gu) || []) {
    let start = lastEnd, end = lastEnd;
    if (!/^\s+$/u.test(piece)) {
      start = words[index]?.start;
      let joined = '';
      while (joined !== piece && index < words.length) {
        const word = words[index++];
        joined += word.text.trim();
        end = word.end;
        if (!piece.startsWith(joined)) throw new Error(`Alignment does not match the script near ${piece}.`);
      }
      if (joined !== piece || !Number.isFinite(start) || end <= start) throw new Error(`Missing measured timing for ${piece}.`);
      lastEnd = end;
    }
    for (const char of [...piece]) {
      a.characters.push(char);
      a.character_start_times_seconds.push(start);
      a.character_end_times_seconds.push(end);
    }
  }
  if (index !== words.length) throw new Error('Alignment contains extra words.');
  return a;
}
