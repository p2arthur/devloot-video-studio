import { expect, it, vi } from 'vitest';
import type { Project } from '../../shared/types';
const local = vi.hoisted(() => vi.fn());
vi.mock('../../server/local-voice', () => ({ generateLocalVoice: local }));
import { generateVoice } from '../../server/providers';

it('never falls back to a paid API when local narration fails', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  local.mockRejectedValueOnce(new Error('Local model unavailable'));
  try {
    await expect(generateVoice({ settings: { speechProvider: 'voicestudio' } } as Project)).rejects.toThrow('Local model unavailable');
    expect(fetch).not.toHaveBeenCalled();
  } finally { fetch.mockRestore(); }
});
