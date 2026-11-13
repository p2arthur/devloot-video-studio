import { z } from 'zod';
import { wordCount } from '../shared/script';

/** Edit one paragraph at a time, keeping the rest of a useful draft intact. */
export function planLengthRepair(scenes: { narration: string }[], budget: { min: number; max: number }) {
  const counts = scenes.map(s => wordCount(s.narration));
  const total = counts.reduce((a,b) => a+b,0);
  if (total >= budget.min && total <= budget.max) return;
  const longer = total > budget.max;
  const indices = scenes.map((_,i) => i);
  // Preserve a working hook when possible; expand a middle scene rather than the CTA.
  const choices = longer ? indices : indices.filter(i => i > 0 && i < scenes.length - 1);
  const index = (choices.length ? choices : indices).sort((a,b) => longer ? counts[b]-counts[a] : counts[a]-counts[b])[0];
  const others = total - counts[index];
  const max = longer ? Math.max(Math.floor(budget.max / scenes.length), budget.max - others) : budget.max - others;
  const min = longer ? Math.min(max, Math.max(10, budget.min - others)) : budget.min - others;
  const target = Math.max(min, Math.min(max, Math.round((budget.min + budget.max) / 2 / (longer ? scenes.length : 1) - (longer ? 0 : others))));
  // Provider-constrained whole paragraphs, including a sentence ending. No truncation or padding.
  const pattern = new RegExp(`^(?:\\S+ ){${min - 1},${max - 1}}\\S+[.!?]$`);
  return { index, min, max, target, total, schema: z.object({ narration: z.string().max(1600).regex(pattern) }) };
}
