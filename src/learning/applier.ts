/** claw-rl Learning Applier — TS migration */
export interface AppliedChange {
  id: string;
  target: string;
  before: unknown;
  after: unknown;
  reason: string;
  reversible: boolean;
  timestamp: string;
}

export class LearningApplier {
  private history: AppliedChange[] = [];
  private maxHistory: number;

  constructor(maxHistory = 100) { this.maxHistory = maxHistory; }

  /** Apply a learned change */
  apply(target: string, before: unknown, after: unknown, reason: string, reversible = true): AppliedChange {
    const change: AppliedChange = {
      id: `apply-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      target, before, after, reason, reversible,
      timestamp: new Date().toISOString(),
    };
    this.history.push(change);
    if (this.history.length > this.maxHistory) this.history = this.history.slice(-this.maxHistory);
    return change;
  }

  /** Rollback last reversible change */
  rollback(): AppliedChange | null {
    for (let i = this.history.length - 1; i >= 0; i--) {
      if (this.history[i].reversible) {
        const change = this.history.splice(i, 1)[0];
        // Swap before/after
        return { ...change, before: change.after, after: change.before, reason: `Rollback: ${change.reason}` };
      }
    }
    return null;
  }

  recent(limit = 20): AppliedChange[] { return this.history.slice(-limit); }

  get changeCount(): number { return this.history.length; }
}

/** claw-rl Optimizer — TS migration */
export interface OptimizationResult {
  parameter: string;
  oldValue: number;
  newValue: number;
  improvement: number;
}

export class Optimizer {
  private params = new Map<string, { value: number; min: number; max: number; step: number }>();

  /** Register a tunable parameter */
  register(name: string, initial: number, min = 0, max = 1, step = 0.01): void {
    this.params.set(name, { value: initial, min, max, step });
  }

  /** Try to optimize a parameter */
  optimize(name: string, direction: "up" | "down"): OptimizationResult | null {
    const p = this.params.get(name);
    if (!p) return null;

    const oldValue = p.value;
    const delta = direction === "up" ? p.step : -p.step;
    p.value = Math.max(p.min, Math.min(p.max, p.value + delta));

    return {
      parameter: name,
      oldValue: Math.round(oldValue * 1000) / 1000,
      newValue: Math.round(p.value * 1000) / 1000,
      improvement: Math.round(Math.abs(p.value - oldValue) * 1000) / 1000,
    };
  }

  /** Get current parameter values */
  values(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [k, v] of this.params) result[k] = Math.round(v.value * 1000) / 1000;
    return result;
  }
}
