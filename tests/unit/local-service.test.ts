import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalService } from '../../server/local-service';

afterEach(() => vi.useRealTimers());
function fixture(external = false) {
  let up = external;
  const stop = vi.fn(async () => { up = false; });
  const start = vi.fn(async () => { up = true; return { stop, exited: () => false }; });
  const service = new LocalService({ ready: async () => up, start, wait: async () => {}, attempts: 2, idleMs: 100 });
  return { service, start, stop };
}
describe('on-demand speech service', () => {
  it('starts once for concurrent requests, never stops during work, then idles down', async () => {
    vi.useFakeTimers();
    const { service, start, stop } = fixture();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const a = service.use(() => gate), b = service.use(async () => 2);
    await b;
    expect(start).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(stop).not.toHaveBeenCalled();
    release(); await a;
    await vi.advanceTimersByTimeAsync(101);
    expect(stop).toHaveBeenCalledTimes(1);
    await service.use(async () => {});
    expect(start).toHaveBeenCalledTimes(2);
    await service.stop();
  });
  it('reuses but never stops an externally started backend', async () => {
    vi.useFakeTimers();
    const { service, start, stop } = fixture(true);
    await service.use(async () => {});
    await vi.advanceTimersByTimeAsync(200);
    await service.stop();
    expect(start).not.toHaveBeenCalled(); expect(stop).not.toHaveBeenCalled();
  });
  it('cleans up failed startup and allows a later attempt', async () => {
    const stop = vi.fn(async () => {});
    const start = vi.fn(async () => ({ stop, exited: () => true }));
    const service = new LocalService({ ready: async () => false, start, wait: async () => {}, attempts: 1, idleMs: 100 });
    await expect(service.use(async () => {})).rejects.toThrow('stopped during startup');
    await expect(service.use(async () => {})).rejects.toThrow('stopped during startup');
    expect(start).toHaveBeenCalledTimes(2); expect(stop).toHaveBeenCalledTimes(2);
  });
});
