import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const names = ['devloot-repo-research', 'devloot-video-story', 'devloot-spoken-copy'];

/** Load project-owned skills on every run, including prompt audit logs. */
export async function scriptSkills() {
  return Promise.all(names.map(async name => {
    let content = await readFile(new URL(`../.agents/skills/${name}/SKILL.md`, import.meta.url), 'utf8');
    if (name === 'devloot-video-story') content += '\n\n' + await readFile(new URL('../.agents/skills/devloot-video-story/references/nobelium-example.md', import.meta.url), 'utf8');
    return { name, sha256: createHash('sha256').update(content).digest('hex'), content: content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim() };
  }));
}

/** Shared across drafting, editorial review, and the smaller length-repair prompt. */
export const openingHookDirections = `Start the narration with the viewer's concrete problem or desired result, before naming the repository. Choose one of two forms: (1) a specific question such as "Want to [outcome]?", "Tired of [frustration]?", or "Sick of [recurring problem]?"; (2) a direct action/outcome such as "Test trading setups on your own computer." Immediately follow with the repo name and how it helps, in the same opening scene. Prefer a short first sentence that is clear when heard alone. No "Meet [repo]", "[repo] is an open-source...", greetings, generic curiosity questions, or star counts as the opening. Choose the form that fits the supported use case; do not mechanically reuse one prefix. A question must name the actual problem, not just "Want to improve your workflow?" Keep the tone conversational, without inventing frustration or attacking other products. Costs, quantities, local execution, and guarantees must be supported by the supplied evidence. "Without spending a cent" and "100,000 trades" are not stock hook phrases; never infer them from an open-source license. Local execution does not mean no data leaves the device: hosted model calls, connected chat platforms, and diagnostics can still send data out. Do not make blanket cloud/privacy promises. Preserve this problem/solution-first structure during revisions.`;
