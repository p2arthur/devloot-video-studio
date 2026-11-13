import { beforeEach, expect, it, vi } from 'vitest';
import type { Project } from '../../shared/types';
const mocks = vi.hoisted(() => ({ script: vi.fn(), voice: vi.fn(), capture: vi.fn(), render: vi.fn(), guide: vi.fn() }));
vi.mock('../../server/quick-guide', () => ({ ensureQuickGuide: mocks.guide }));
vi.mock('../../server/providers', () => ({ generateScript: mocks.script, generateVoice: mocks.voice }));
vi.mock('../../server/render', () => ({ captureProject: mocks.capture, renderProject: mocks.render }));
import { generateFullVideo } from '../../server/production';
const fixture = () => ({ scriptOrigin: 'README excerpts · edit these into a spoken script', settings: { provider: 'ollama' }, scenes: [], exports: [] } as unknown as Project);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.script.mockImplementation(async p => ({ ...p, scriptOrigin: 'ollama / model', scenes: [{ id: 'generated' }] }));
  mocks.guide.mockImplementation(async p => ({ ...p, quickGuides:[{id:'guide'}] }));
  mocks.capture.mockImplementation(async p => p);
  mocks.voice.mockResolvedValue({ key: 'cached-voice' });
  mocks.render.mockResolvedValue({ id: 'export', mode: 'final' });
});
it('runs script, captures, narration, and final export with checkpoints', async () => {
  const save = vi.fn(p => structuredClone(p));
  const result = await generateFullVideo(fixture(), vi.fn(), save);
  expect(result.exports).toEqual([{ id: 'export', mode: 'final' }]);
  expect(save).toHaveBeenCalledTimes(4);
  expect(save.mock.calls[0][0].scriptOrigin).toBe('ollama / model');
  expect(mocks.render).toHaveBeenCalledWith(expect.objectContaining({ voice: { key: 'cached-voice' } }), 'final', expect.any(Function));
});
it('preserves manual and previously edited/generated scripts', async () => {
  for (const p of [{ ...fixture(), scriptOrigin: 'Edited script' }, { ...fixture(), settings: { provider: 'manual' } } as Project]) {
    await generateFullVideo(p, vi.fn(), p => p);
  }
  expect(mocks.script).not.toHaveBeenCalled();
});
it('retains the generated script and voice after a failed render for retry', async () => {
  let saved = fixture();
  const checkpoint = (p: Project) => (saved = structuredClone(p));
  mocks.render.mockRejectedValueOnce(new Error('Encoder failed'));
  await expect(generateFullVideo(saved, vi.fn(), checkpoint)).rejects.toThrow('Encoder failed');
  expect(saved.voice?.key).toBe('cached-voice');
  await generateFullVideo(saved, vi.fn(), checkpoint);
  expect(mocks.script).toHaveBeenCalledTimes(1);
});
it('stops on a voice error without rendering or automatically retrying', async () => {
  mocks.voice.mockRejectedValueOnce(new Error('Voice unavailable'));
  await expect(generateFullVideo(fixture(), vi.fn(), p => p)).rejects.toThrow('Voice unavailable');
  expect(mocks.render).not.toHaveBeenCalled();
  expect(mocks.voice).toHaveBeenCalledTimes(1);
});
it('does not duplicate a cached export', async () => {
  const p = fixture(); p.exports = [{ id: 'export', mode: 'final' } as any];
  expect((await generateFullVideo(p, vi.fn(), p => p)).exports).toHaveLength(1);
});

it('does not spend on narration or render when the promised guide cannot be generated',async()=>{
 mocks.guide.mockRejectedValue(new Error('Guide sources unavailable'));
 await expect(generateFullVideo(fixture(),vi.fn(),p=>p)).rejects.toThrow('Guide sources unavailable');
 expect(mocks.voice).not.toHaveBeenCalled();expect(mocks.render).not.toHaveBeenCalled();
});
