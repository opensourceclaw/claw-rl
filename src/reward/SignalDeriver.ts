/** claw-rl v6.2.0 — Reward signal deriver */
import { DEFAULT_REWARD_MAPPING, type RewardMapping, type TaskOutcome } from "../feedback/types.js";

/** Base efficiency time (ms) that yields a full efficiency bonus when met or beaten. */
export const DEFAULT_EFFICIENCY_BASELINE_MS = 60_000;

export interface DerivedSignals {
  success: boolean;
  durationMs: number;
  efficiency: number;
}

export type DeriverConfig = Partial<RewardMapping> & {
  efficiencyBaselineMs?: number;
};

/**
 * Derives a scalar reward from success/failure/time metrics.
 *
 * - success   -> +mapping.success
 * - failure   -> -mapping.failure (as configured)
 * - timeout   -> mapping.timeout
 * - time efficiency -> additive bonus in [0, mapping.efficiencyMaxBonus],
 *   linearly mapped from 0 (slowest) to efficiencyMaxBonus (fastest/-baseline).
 *
 * Reward is clamped to [-1, 1].
 */
export class SignalDeriver {
  private mapping: RewardMapping;
  private baselineMs: number;

  constructor(config: DeriverConfig = {}) {
    this.mapping = {
      ...DEFAULT_REWARD_MAPPING,
      ...(config as Partial<RewardMapping>),
    };
    this.baselineMs = config.efficiencyBaselineMs ?? DEFAULT_EFFICIENCY_BASELINE_MS;
    if (this.baselineMs <= 0) this.baselineMs = DEFAULT_EFFICIENCY_BASELINE_MS;
  }

  get mappingConfig(): RewardMapping { return { ...this.mapping }; }

  /**
   * Efficiency factor in [0, 1]; 1 == as fast as possible (0ms),
   * 0 == at/slower than baseline. Linear between the two.
   */
  efficiency(outcome: Pick<TaskOutcome, "durationMs">): number {
    const dur = typeof outcome.durationMs !== "number" || !Number.isFinite(outcome.durationMs) ? 0 : outcome.durationMs;
    const d = dur <= 0 ? 0 : dur;
    return Math.max(0, Math.min(1, 1 - d / this.baselineMs));
  }

  /** Derive an efficiency bonus in [0, efficiencyMaxBonus]. */
  efficiencyBonus(outcome: Pick<TaskOutcome, "durationMs">): number {
    return Math.round(this.efficiency(outcome) * this.mapping.efficiencyMaxBonus * 1000) / 1000;
  }

  /** Derive the full reward for a task outcome. */
  derive(outcome: TaskOutcome): number {
    let base: number;
    if (outcome.timedOut) {
      base = this.mapping.timeout;
    } else if (outcome.success) {
      base = this.mapping.success;
    } else {
      base = this.mapping.failure;
    }
    const bonus = outcome.success && !outcome.timedOut ? this.efficiencyBonus(outcome) : 0;
    const reward = base + bonus;
    // Floor at -1 (protects failure/timeout extremes); fast success may
    // exceed +1.0 up to success + efficiencyMaxBonus per the reward spec.
    return Math.round(Math.max(-1, reward) * 1000) / 1000;
  }

  /** Extract the structured signals used inside a FeedbackEntry. */
  signals(outcome: TaskOutcome): DerivedSignals {
    return {
      success: outcome.success,
      durationMs: outcome.durationMs,
      efficiency: Math.round(this.efficiency(outcome) * 1000) / 1000,
    };
  }
}
