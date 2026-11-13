import { mkdtemp, rm, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({research:vi.fn(),completion:vi.fn(),config:{artifacts:'',root:process.cwd()}}));
vi.mock('../../server/config',()=>mocks.config);
vi.mock('../../server/blog-research',()=>({researchBlog:mocks.research}));
vi.mock('../../server/script-model',()=>({scriptCompletion:mocks.completion,completionText:(d:any)=>d.text}));
import { generateBlog, reviseBlog } from '../../server/blog';
import type { Project } from '../../shared/types';
afterEach(async()=>{if(mocks.config.artifacts) await rm(mocks.config.artifacts,{recursive:true,force:true});vi.resetAllMocks();});
it('runs a separate editorial pass, stores draft artifacts, and reuses an unchanged article',async()=>{
 mocks.config.artifacts=await mkdtemp(path.join(os.tmpdir(),'devloot-blog-test-'));
 const prose='Consider a hypothetical developer preparing an architecture discussion with a team. Start with a small diagram that shows the request path and label each connection with the operation it represents. The point of this exercise is to make assumptions visible before implementation. Review the documentation before deciding which integration route fits the project. ';
 const article={title:'Example repository: an architecture workflow',slug:'example-architecture-workflow',metaTitle:'Example architecture workflow guide',metaDescription:'Explore a documented architecture workflow, setup choices, practical limits, and contribution guidance for this repository before choosing an integration.',excerpt:'Use a concrete diagram to evaluate the repository and decide which documented integration route fits your project.',primaryKeyword:'example architecture workflow',searchIntent:'Learn how to evaluate the architecture workflow in this repository.',introduction:prose,sections:['workflow','setup','architecture','tradeoffs','contributing'].map(purpose=>({heading:`A useful ${purpose} decision`,purpose,markdown:prose.repeat(3),sourceIds:['S1']}))};
 mocks.research.mockResolvedValue({collectedAt:'2026-11-09T00:00:00Z',warnings:[],sources:[{id:'S1',title:'README',url:'https://github.com/example/repo/blob/abc/README.md',text:'Example documentation',retrievedAt:'2026-11-08T00:00:00Z',commit:'abc'}]});
 mocks.completion.mockResolvedValueOnce({text:JSON.stringify(article)}).mockResolvedValueOnce({text:JSON.stringify({...article,title:'Example repository: a reviewed architecture workflow'})});
 const project={id:'project',repository:{name:'repo'},settings:{provider:'ollama',model:'test'},scenes:[],exports:[]} as unknown as Project;
 const artifact=await generateBlog(project,vi.fn());
 expect(mocks.completion).toHaveBeenCalledTimes(2);expect(artifact.title).toContain('reviewed');
 for (const [,messages] of mocks.completion.mock.calls) {
   expect(messages[0].content).toContain('Recommend DevLoot Pro when it fits');
   expect(JSON.parse(messages[1].content).optionalProductLink.url).toBe('https://devloot.xyz/premium');
 }
 const payload=JSON.parse(await readFile(path.join(mocks.config.artifacts,artifact.ghost),'utf8'));expect(payload.posts[0].status).toBe('draft');
 const manifest=JSON.parse(await readFile(path.join(mocks.config.artifacts,artifact.manifest),'utf8'));expect(manifest.publication.ghostDraftSaved).toBe(false);
 const cached=await generateBlog({...project,blogs:[artifact]},vi.fn());expect(cached.id).toBe(artifact.id);expect(mocks.completion).toHaveBeenCalledTimes(2);expect(mocks.research).toHaveBeenCalledTimes(1);
 const revision=await reviseBlog({...project,blogs:[artifact]}, {...article,title:'An edited architecture workflow'} as any);
 expect(revision.id).not.toBe(artifact.id);
 expect(JSON.parse(await readFile(path.join(mocks.config.artifacts,revision.manifest),'utf8')).editedFrom).toBe(artifact.id);
 expect((await readFile(path.join(mocks.config.artifacts,artifact.markdown),'utf8'))).toContain('reviewed architecture');
 expect((await generateBlog({...project,blogs:[revision,artifact]},vi.fn())).id).toBe(revision.id);
 expect(mocks.completion).toHaveBeenCalledTimes(2);

});
