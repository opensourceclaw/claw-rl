/**
 * claw-rl v6.0.0 — Daemon (TypeScript)
 * Ported from skill/scripts/daemon.py
 * Background learning daemon with event handling.
 */

export interface DaemonConfig {
  pollIntervalMs?: number;
  workspace?: string;
  autoLearn?: boolean;
}

export class RLDaemon {
  private config: DaemonConfig;
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private onError?: (err: Error) => void;

  constructor(config: DaemonConfig = {}) {
    this.config = { pollIntervalMs: 30000, autoLearn: true, ...config };
  }

  start(learningLoop: any): void {
    if (this.running) return;
    this.running = true;

    this.timer = setInterval(async () => {
      try {
        if (this.config.autoLearn && learningLoop?.processLearning) {
          await learningLoop.processLearning();
        }
      } catch (err) {
        this.onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    }, this.config.pollIntervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  isRunning(): boolean { return this.running; }

  setErrorHandler(handler: (err: Error) => void): void {
    this.onError = handler;
  }
}
