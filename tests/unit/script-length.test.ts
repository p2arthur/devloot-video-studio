import { expect, it } from 'vitest';
import { planLengthRepair } from '../../server/script-length';
import { scriptWordBudget, wordCount } from '../../shared/script';
const paragraph=(words:number)=>Array(words).fill('word').join(' ')+'.';
it.each([5,6,7])('repairs %i-scene scripts monotonically without changing unselected scenes', count => {
  for(const take of ['min','target','max'] as const) for(const seconds of [55,60,90,120]) for(const original of [120,145,184,254,292,400]) {
    const full=scriptWordBudget(seconds),budget={min:full.min-9,max:full.max-9};
    const scenes=Array.from({length:count},(_,i)=>({narration:paragraph(Math.floor(original/count)+(i<original%count?1:0))}));
    let edits=0;
    for(let plan=planLengthRepair(scenes,budget);plan;plan=planLengthRepair(scenes,budget)) {
      const previous=Math.abs(plan.total-Math.max(budget.min,Math.min(budget.max,plan.total)));
      const result=plan.schema.parse({narration:paragraph(plan[take])});
      scenes[plan.index]=result;
      const total=wordCount(scenes.map(s=>s.narration).join(' '));
      const distance=Math.abs(total-Math.max(budget.min,Math.min(budget.max,total)));
      expect(distance).toBeLessThan(previous);edits++;expect(edits).toBeLessThanOrEqual(count);
    }
  }
});
it('preserves the hook and closing when expanding a slightly short script',()=>{
  const scenes=[25,22,23,21,22,23].map(n=>({narration:paragraph(n)}));
  const plan=planLengthRepair(scenes,{min:141,max:165})!;
  expect(plan.index).toBeGreaterThan(0);expect(plan.index).toBeLessThan(scenes.length-1);
  expect(plan.schema.safeParse({narration:paragraph(plan.min-1)}).success).toBe(false);
  expect(plan.schema.safeParse({narration:paragraph(plan.max+1)}).success).toBe(false);
  expect(plan.schema.safeParse({narration:paragraph(plan.min).slice(0,-1)}).success).toBe(false);
});
