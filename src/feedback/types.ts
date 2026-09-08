/** claw-rl v6.2.0 — Auto Feedback shared types */

/**
 * v6.6.0 — Precision face of a task outcome: test delta evidence carried by the
 * host. Absence of the face means "no evidence" (treated neutrally), not a zero.
 */
export interface OutcomePrecisionFace {
  /** 测试差分：本任务实现带来的测试通过/回归计数 */
  testsImproved: number;
  testsRegressed: number;
  /** claw-eva 结构契约风险分 [0,1]；缺省时按中性处理 */
  contractRisk?: number;
}

/** Raw outcome of a single task execution. */
export interface TaskOutcome {
  taskId: string;
  success: boolean;
  durationMs: number;
  timedOut?: boolean;
  metadata?: Record<string, unknown>;
  /** v6.6.0 新增（可选）：Precision 面 */
  precisionFace?: OutcomePrecisionFace;
}

/** Structured signals derived from an outcome (see SignalDeriver). */
export interface DerivedSignals {
  success: boolean;
  durationMs: number;
  efficiency: number;
  /** v6.6.0 新增（可选）：precision 子面；仅当 outcome 带 precisionFace 时附 */
  precision?: {
    rPrecision: number;
    diffComponent: number;      // testsImproved / (testsImproved + testsRegressed)
    contractRiskUsed: number;   // 实际合成用的 contractRisk 值
    contractRiskSource: "eva" | "default"; // 缺省时 "default"（验收要求标记）
  };
}

/** Structured feedback entry produced by the AutoFeedbackCollector. */
export interface FeedbackEntry {
  taskId: string;
  timestamp: number;
  reward: number;
  signals: DerivedSignals;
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
    /** v6.6.0（T1）：diffComponent vs contractRisk 的合成权重 [0,1]，缺省 0.3 */
    precisionContractWeight?: number;
    /** v6.6.0（T3）：verify shaping 可加权重 [0,1]，缺省 0.05 */
    verifyShapingWeight?: number;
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
