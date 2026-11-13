import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Project, Repository } from '../../shared/types';
const state = vi.hoisted(() => ({ directory: '', key: 'test-jev-key', completion: vi.fn() }));
vi.mock('../../server/config', () => ({ get artifacts() { return state.directory; }, config: { get jevKey() { return state.key; }, jevModel: 'typesafe/jev-1.13' } }));
vi.mock('../../server/script-model', () => ({ scriptCompletion: state.completion, completionText: (x: any) => x.content }));
const { assessRepository, readAssessmentAnswer } = await import('../../server/repository-assessment');
const answer = { choice: 'supported', confidence: .9, probabilities: { supported: .9, unsupported: .03, unknown: .07 } };
const sources = [{ id: 'readme:faq', sectionId: 'faq', kind: 'readme', text: 'Grouping is unsupported. Use filtered views.' }];
const p = { id: 'fixture', settings: { provider: 'ollama', model: 'local' } } as Project;
const repo = { owner: 'a', name: 'b', commit: 'sha' } as Repository;
afterEach(async () => { vi.unstubAllGlobals(); if (state.directory) await rm(state.directory, { recursive: true, force: true }); state.key = 'test-jev-key'; });
describe('bounded repository assessment', () => {
  it.each([undefined, {}, { ...answer, confidence: .3 }, { ...answer, probabilities: { supported: .3, unsupported: .1, unknown: .6 } }, { ...answer, probabilities: { supported: .9, unsupported: .9, unknown: .9 } }])('keeps missing, uncertain and incoherent judgments unknown', value => {
    expect(readAssessmentAnswer(value).verdict).toBe('unknown');
  });
  it('accepts a supported judgment with coherent probabilities', () => expect(readAssessmentAnswer(answer).verdict).toBe('supported'));
  it('sends exact attached evidence to JEV, caches identical inputs and invalidates changed evidence', async () => {
    state.directory = await mkdtemp(path.join(tmpdir(), 'devloot-assessment-'));
    state.completion.mockResolvedValue({ content: JSON.stringify({ angles: Array.from({ length: 4 }, () => ({ angle: 'Check whether filtered views suit your writing workflow.', evidenceIds: ['readme:faq'] })) }) });
    const request = vi.fn(async () => new Response(JSON.stringify({ model: 'typesafe/jev-1.13-snapshot', answers: { angle_0: answer, angle_1: answer, angle_2: {}, angle_3: { ...answer, choice: 'unknown', confidence: .9, probabilities: { supported: .05, unsupported: .05, unknown: .9 } } } })));
    vi.stubGlobal('fetch', request);
    const first = await assessRepository(p, repo, sources);
    const again = await assessRepository(p, repo, sources);
    expect(again).toEqual(first); expect(request).toHaveBeenCalledTimes(1);
    expect(first?.angles.map(a => a.verdict)).toEqual(['supported', 'supported', 'unknown', 'unknown']);
    const options = (request.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(options.body as string).state.candidates.angle_0.evidence).toEqual(sources);
    await assessRepository(p, repo, [{ ...sources[0], text: 'Grouping is now supported.' }]);
    expect(request).toHaveBeenCalledTimes(2);
  });
  it('does not call a provider when disabled', async () => {
    state.key = ''; const request = vi.fn(); vi.stubGlobal('fetch', request);
    expect(await assessRepository(p, repo, sources)).toBeUndefined(); expect(request).not.toHaveBeenCalled();
  });
  it('rejects invented source ids before a paid judgment call', async () => {
    state.directory = await mkdtemp(path.join(tmpdir(), 'devloot-assessment-'));
    state.completion.mockResolvedValue({ content: JSON.stringify({ angles: Array.from({ length: 4 }, () => ({ angle: 'A claim with invented source material.', evidenceIds: ['imaginary'] })) }) });
    const request = vi.fn(); vi.stubGlobal('fetch', request);
    await expect(assessRepository(p, repo, sources)).rejects.toThrow('unknown source'); expect(request).not.toHaveBeenCalled();
  });
});
