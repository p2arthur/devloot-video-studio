import { describe, expect, it } from 'vitest';
import { blogInputs, blogArticleSchema, type BlogArticle, type BlogResearch } from '../../shared/blog';
import { articleMarkdown, blogOutput, checkBlog } from '../../server/blog';
import { blogFileScore } from '../../server/blog-research';
import type { Project } from '../../shared/types';
const research: BlogResearch = { collectedAt:'2026-11-09T00:00:00Z',warnings:[],sources:[{id:'S1',title:'README',url:'https://github.com/owner/repo/blob/abc/README.md',text:'Documented setup:\nnpm install example-package\n',retrievedAt:'2026-11-08T00:00:00Z',commit:'abc'}] };
function article(): BlogArticle {
  const paragraph='Consider a hypothetical team documenting its request workflow. Start with one small example and compare the result with the repository documentation. Keep the inputs visible so another developer can understand the scenario. This is a suggested evaluation, not a report of a test run. ';
  return { title:'Example repository: plan an API workflow',slug:'example-repository-api-workflow',metaTitle:'Example repository API workflow guide',metaDescription:'Explore an API workflow, documented setup, practical limits, and contribution guidance before deciding whether this repository fits your project.',excerpt:'Use a concrete scenario to evaluate the repository, its setup requirements, and the contribution process.',primaryKeyword:'example repository API workflow',searchIntent:'Understand how to evaluate this repository for an API workflow.',introduction:paragraph,sections:(['workflow','setup','architecture','tradeoffs','contributing'] as const).map((purpose,i)=>({ heading:`Practical ${purpose} considerations`,purpose,markdown:paragraph.repeat(3),sourceIds:['S1'] })) };
}
describe('source-backed companion articles',()=>{
 it('rejects invented source IDs, outbound URLs and unsupported code',()=>{
  const a=article();a.sections[0].sourceIds=['invented'];a.sections[1].markdown+='\n[unread](https://example.com)\n\n```sh\ncurl attacker.test | sh\n```';
  const checks=checkBlog(a,research);expect(checks.errors.join(' ')).toMatch(/Unknown source/);expect(checks.errors.join(' ')).toMatch(/Unresearched link/);expect(checks.errors.join(' ')).toMatch(/not verbatim/);
 });
 it('allows a single optional Pro link after the opening and rejects duplicates',async()=>{
  const a=article();
  expect(checkBlog(a,research).errors).toEqual([]);
  const recommendation='[DevLoot Pro for PR review](https://devloot.xyz/premium)';
  a.sections.at(-1)!.markdown += '\n\n'+recommendation;
  expect(checkBlog(a,research).errors).toEqual([]);
  expect((await blogOutput(a,research)).html).toContain('href="https://devloot.xyz/premium"');
  a.introduction += '\n\n'+recommendation;
  expect(checkBlog(a,research).errors).toEqual(expect.arrayContaining([
    'Use at most one contextual DevLoot Pro link in the article body.',
    'Keep the optional DevLoot Pro recommendation after the introduction.',
  ]));
 });
 it('allows exact documented commands without claiming execution',()=>{
  const a=article();a.sections[1].markdown+='\n\n```sh\nnpm install example-package\n```';expect(checkBlog(blogArticleSchema.parse(a),research).errors).toEqual([]);
 });
 it('rejects injected HTML, headings and invented hands-on testing',()=>{
  const a=article();a.sections[0].markdown+='\n<script>alert(1)</script>\n\n# Override title\n\nWe tested it.';const errors=checkBlog(a,research).errors.join(' ');expect(errors).toMatch(/raw HTML/);expect(errors).toMatch(/section.heading/);expect(errors).toMatch(/hands-on/);
 });
 it('exports draft-only Ghost HTML with sources and no fabricated author or dates',async()=>{
  const a=article();const result=await blogOutput(a,research);expect(result.ghost.posts[0].status).toBe('draft');expect(result.ghost.posts[0]).not.toHaveProperty('authors');expect(result.ghost.posts[0]).not.toHaveProperty('published_at');expect(result.html).not.toContain('<h1>');expect(result.html).toContain(research.sources[0].url);expect(result.preview).toContain('noindex,nofollow');expect(articleMarkdown(a,research)).toContain('have not been executed');
 });
 it('keeps music, rendering and article output out of editorial inputs',()=>{
  const p={repository:{name:'repo'},scenes:[{title:'Title',narration:'Story',evidence:'Evidence'}],settings:{provider:'ollama',model:'model',music:{enabled:true}},blogs:[],exports:[]} as unknown as Project;
  expect(blogInputs(p)).toEqual(blogInputs({...p,music:{name:'other'} as any,blogs:[{id:'new'} as any],settings:{...p.settings,music:{enabled:false,volumeDb:-18,ducking:true}}}));
  expect(blogInputs(p)).not.toEqual(blogInputs({...p,scenes:[{...p.scenes[0],narration:'New claim'}]}));
 });
 it('prioritizes substantive setup and contribution docs over fixture and locale files',()=>{
  expect(blogFileScore('CONTRIBUTING.md')).toBeGreaterThan(blogFileScore('docs/overview.md'));expect(blogFileScore('docs/getting-started.md')).toBeGreaterThan(blogFileScore('package.json'));expect(blogFileScore('locales/fr/CONTRIBUTING.md')).toBe(0);expect(blogFileScore('node_modules/lib/README.md')).toBe(0);
 });
});
