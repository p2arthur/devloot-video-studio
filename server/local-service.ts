/** Own only processes started here. Health checks never start a service. */
export class LocalService {
  private starting?: Promise<void>;
  private stopping?: Promise<void>;
  private child?: { stop: () => Promise<void>; exited: () => boolean };
  private users = 0;
  private idle?: ReturnType<typeof setTimeout>;
  constructor(private io: {
    ready: () => Promise<boolean>;
    start: () => Promise<{ stop: () => Promise<void>; exited: () => boolean }>;
    wait: () => Promise<void>;
    attempts: number;
    idleMs: number;
  }) {}
  get managed() { return !!this.child && !this.child.exited(); }
  private async ensure() {
    await this.stopping;
    if (this.starting) return this.starting;
    this.starting = (async () => {
      if (await this.io.ready()) return;
      this.child = await this.io.start();
      try {
        for (let i = 0; i < this.io.attempts; i++) {
          if (this.child.exited()) throw new Error('VoiceStudio stopped during startup. Check its backend log.');
          if (await this.io.ready()) return;
          await this.io.wait();
        }
        throw new Error('VoiceStudio did not become ready within the startup time limit.');
      } catch (error) { await this.stop(); throw error; }
    })();
    try { await this.starting; } finally { this.starting = undefined; }
  }
  async use<T>(task: () => Promise<T>): Promise<T> {
    clearTimeout(this.idle);
    this.users++;
    try { await this.ensure(); return await task(); }
    finally {
      if (--this.users === 0 && this.child) {
        this.idle = setTimeout(() => { void this.stop(); }, this.io.idleMs);
        this.idle.unref();
      }
    }
  }
  async stop() {
    if (this.stopping) return this.stopping;
    clearTimeout(this.idle);
    const child = this.child;
    this.child = undefined;
    this.stopping = child ? child.stop() : Promise.resolve();
    try { await this.stopping; } finally { this.stopping = undefined; }
  }
}
