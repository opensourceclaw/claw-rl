/** claw-rl v6.2.0 — Auto Feedback shared types */

/** Raw outcome of a single task execution. */
export interface TaskOutcome {
  taskId: string;
  success: boolean;
  durationMs: number;
  timedOut?: boolean;
  metadata?: Record<string, unknown>;
}

/** Structured feedback entry produced by the AutoFeedbackCollector. */
export interface FeedbackEntry {
  taskId: string;
  timestamp: number;
  reward: number;
  signals: {
    success: boolean;
    durationMs: number;
    efficiency: number;
  };
  rawOutcome: TaskOutcome;
}

/** Reward mapping configuration for the SignalDeriver. */
export interface RewardMapping {
  success: number;
  failure: number;
  timeout: number;
  /** Max bonus applied for perfect time efficiency (0..efficiencyMaxBonus). */
  efficiencyMaxBonus: number;
}

/** Auto-feedback configuration section. */
export interface AutoFeedbackConfig {
  auto_feedback: boolean;
  feedback: {
    dedupWindowMs: number;
    rewardMapping: RewardMapping;
  };
}

/** Default reward mapping per the task spec. */
export const DEFAULT_REWARD_MAPPING: RewardMapping = {
  success: 1.0,
  failure: -0.5,
  timeout: -0.3,
  efficiencyMaxBonus: 0.5,
};

/** Default dedup sliding window: 1 hour. */
export const DEFAULT_DEDUP_WINDOW_MS = 3600000;
