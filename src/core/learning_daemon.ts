/** claw-rl Learning Daemon — TS migration */
export interface LearningCycle {
  id: string;
  startTime: number;
  endTime?: number;
  rewardsProcessed: number;
  patternsUpdated: number;
  status: "running" | "completed" | "error";
}

export class LearningDaemon {
  private intervalMs: number;
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private cycles: LearningCycle[] = [];
  private onCycle: (() => Promise<void>) | null = null;

  constructor(intervalSeconds = 300) {
    this.intervalMs = intervalSeconds * 1000;
  }

  /** Start background learning */
  start(onCycle: () => Promise<void>): void {
    if (this.running) return;
    this.running = true;
    this.onCycle = onCycle;

    this.timer = setInterval(async () => {
      await this.runCycle();
    }, this.intervalMs);

    // Run first cycle immediately
    this.runCycle();
  }

  /** Stop background learning */
  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async runCycle(): Promise<void> {
    const cycle: LearningCycle = {
      id: `cycle-${Date.now()}`,
      startTime: Date.now(),
      rewardsProcessed: 0,
      patternsUpdated: 0,
      status: "running",
    };

    try {
      if (this.onCycle) await this.onCycle();
      cycle.status = "completed";
    } catch {
      cycle.status = "error";
    }

    cycle.endTime = Date.now();
    this.cycles.push(cycle);
    if (this.cycles.length > 100) this.cycles = this.cycles.slice(-100);
  }

  get isRunning(): boolean { return this.running; }

  getRecentCycles(limit = 10): LearningCycle[] {
    return this.cycles.slice(-limit);
  }

  get cycleCount(): number { return this.cycles.length; }

  /** Force a learning cycle now */
  async forceCycle(): Promise<void> { await this.runCycle(); }
}
