/** claw-rl Self Improvement — TS migration */
export interface ImprovementCycle {
  id: string;
  trigger: string;
  beforeScore: number;
  afterScore: number;
  delta: number;
  timestamp: string;
}

export class SelfImprovement {
  private cycles: ImprovementCycle[] = [];
  private baseline = 0.5;

  /** Attempt self-improvement */
  cycle(trigger: string, currentScore: number, improvementFn: () => number): ImprovementCycle {
    const before = currentScore;
    const after = improvementFn();

    const cycle: ImprovementCycle = {
      id: `si-${Date.now()}`,
      trigger,
      beforeScore: Math.round(before * 100) / 100,
      afterScore: Math.round(after * 100) / 100,
      delta: Math.round((after - before) * 100) / 100,
      timestamp: new Date().toISOString(),
    };

    this.cycles.push(cycle);
    if (this.cycles.length > 50) this.cycles = this.cycles.slice(-50);

    if (after > this.baseline) this.baseline = after;
    return cycle;
  }

  /** Get average improvement delta */
  averageDelta(): number {
    if (this.cycles.length === 0) return 0;
    return Math.round(
      (this.cycles.reduce((s, c) => s + c.delta, 0) / this.cycles.length) * 100
    ) / 100;
  }

  /** Check if improvement is trending positive */
  isImproving(): boolean {
    return this.averageDelta() > 0;
  }

  get cycleCount(): number { return this.cycles.length; }
  get currentBaseline(): number { return this.baseline; }

  reset(): void { this.cycles = []; this.baseline = 0.5; }
}
