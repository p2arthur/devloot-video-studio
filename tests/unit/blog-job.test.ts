import { beforeEach, expect, it, vi } from 'vitest';
import type { Project } from '../../shared/types';
const mocks=vi.hoisted(()=>({busy:vi.fn(),project:vi.fn(),saveProject:vi.fn(),saveJob:vi.fn(),blog:vi.fn(),full:vi.fn(),render:vi.fn(),voice:vi.fn()}));
vi.mock('../../server/store',()=>({busy:mocks.busy,project:mocks.project,saveProject:mocks.saveProject,saveJob:mocks.saveJob}));
vi.mock('../../server/blog',()=>({generateBlog:mocks.blog}));
vi.mock('../../server/render',()=>({renderProject:mocks.render,captureProject:vi.fn()}));
vi.mock('../../server/providers',()=>({generateVoice:mocks.voice,generateScript:vi.fn()}));
vi.mock('../../server/production',()=>({generateFullVideo:mocks.full}));
import { enqueue } from '../../server/jobs';
beforeEach(()=>vi.resetAllMocks());
it('adds a companion draft without touching speech, soundtrack, or video exports',async()=>{
 const p={id:'p',settings:{music:{enabled:true,selection:'auto'}},voice:{key:'v'},exports:[{id:'video'}],blogs:[]} as unknown as Project;
 mocks.project.mockReturnValue(p);mocks.blog.mockResolvedValue({id:'article',status:'draft'});
 const job=enqueue('p','blog');await vi.waitFor(()=>expect(job.status).toBe('done'));
 expect(p.blogs).toEqual([{id:'article',status:'draft'}]);expect(p.voice).toEqual({key:'v'});expect(p.exports).toEqual([{id:'video'}]);expect(p.settings.music?.selection).toBe('auto');expect(mocks.render).not.toHaveBeenCalled();expect(mocks.voice).not.toHaveBeenCalled();expect(mocks.full).not.toHaveBeenCalled();
});
it('checkpoints the completed video if article generation fails',async()=>{
 const p={id:'p',exports:[]} as unknown as Project, finished={...p,exports:[{id:'video'}]} as unknown as Project;
 mocks.project.mockReturnValue(p);mocks.full.mockResolvedValue(finished);mocks.blog.mockRejectedValue(new Error('Source check failed'));
 const job=enqueue('p','full-blog');await vi.waitFor(()=>expect(job.status).toBe('failed'));
 expect(mocks.saveProject).toHaveBeenCalledWith(finished);expect(job.message).toContain('Source check failed');expect(mocks.blog).toHaveBeenCalledWith(finished,expect.any(Function));
});
