/**
 * claw-rl v6.2.0 — Reward signal deriver
 * v6.6.0 — 增 derive2d()（二维 reward 面，裁决 #1 方案 A）；derive() 冻结。
 */
import {
  DEFAULT_REWARD_MAPPING,
  type DerivedSignals,
  type OutcomePrecisionFace,
  type RewardMapping,
  type TaskOutcome,
} from "../feedback/types.js";
import { SignalFusion } from "../feedback/signal_fusion.js";
import { PRECISION_CONTRACT_WEIGHT_DEFAULT, VERIFY_SHAPING_WEIGHT_DEFAULT } from "./constants.js";
import { verifyBonus } from "./verify-shaping.js";

/** v6.6.0: DerivedSignals 事实源移至 feedback/types.ts（FeedbackEntry.signals 引用），此处 re-export 保持既有导入路径 */
export type { DerivedSignals } from "../feedback/types.js";

/** Base efficiency time (ms) that yields a full efficiency bonus when met or beaten. */
export const DEFAULT_EFFICIENCY_BASELINE_MS = 60_000;

export type DeriverConfig = Partial<RewardMapping> & {
  efficiencyBaselineMs?: number;
  /** v6.6.0（T1）：precision 面 diffComponent 权重 [0,1]，缺省 0.3 */
  precisionContractWeight?: number;
  /** v6.6.0（T3）：verify shaping 可加权重 [0,1]，缺省 0.05（保守） */
  verifyShapingWeight?: number;
};

/** v6.6.0（T1）— derive2d() 的结构化返回。 */
export interface Derive2dResult {
  rRecall: number; // 召回面（成功语义率）[0,1]
  rPrecision: number; // Precision 面 [0,1]
  score: number; // 最终 reward [-1,1]
  /** precision 子面（仅当 outcome 带 precisionFace 时附） */
  precision?: DerivedSignals["precision"];
}

const round3 = (x: number): number => Math.round(x * 1000) / 1000;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * Derives a scalar reward from success/failure/time metrics.
 *
 * - success   -> +mapping.success
 * - failure   -> -mapping.failure (as configured)
 * - timeout   -> mapping.timeout
 * - time efficiency -> additive bonus in [0, mapping.efficiencyMaxBonus],
 *   linearly mapped from 0 (slowest) to efficiencyMaxBonus (fastest/-baseline).
 *
 * v6.6.0 冻结面（裁决 #1/#3）：公式原样保留——只 clamp 下界，fast success
 * 可达 1.5；对称 clamp 仅用于 derive2d/shaping 新路径。
 */
export class SignalDeriver {
  private mapping: RewardMapping;
  private baselineMs: number;
  private precisionContractWeight: number;
  private verifyShapingWeight: number;
  private fusion = new SignalFusion();

  constructor(config: DeriverConfig = {}) {
    this.mapping = {
      ...DEFAULT_REWARD_MAPPING,
      ...(config as Partial<RewardMapping>),
    };
    this.baselineMs = config.efficiencyBaselineMs ?? DEFAULT_EFFICIENCY_BASELINE_MS;
    if (this.baselineMs <= 0) this.baselineMs = DEFAULT_EFFICIENCY_BASELINE_MS;
    this.precisionContractWeight = clamp01(
      config.precisionContractWeight ?? PRECISION_CONTRACT_WEIGHT_DEFAULT,
    );
    this.verifyShapingWeight = clamp01(
      config.verifyShapingWeight ?? VERIFY_SHAPING_WEIGHT_DEFAULT,
    );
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

  /** Derive the full reward for a task outcome. (v6.6.0 冻结面，见类注释) */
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

  /**
   * v6.6.0（T1）— 二维 reward 入口（裁决 #1 方案 A 分段语义）：
   * - 失败/超时面（rRecall=0）：保留旧惩罚（mapping.failure/timeout，效率 bonus=0），
   *   不进入调和——调和是「成功任务的质量比较器」，不是「惩罚分配器」。
   * - 成功面：reward = 1.0（映射 rRecall=1）· harmonic(rRecall, rPrecision)，
   *   随 precision 面下调（precision 差 → 成功奖励打折）。
   * - 时间效率 bonus 不进入调和语义（它是 Recall 内部的旧路径修正项）。
   */
  derive2d(outcome: TaskOutcome): Derive2dResult {
    const success = !!outcome.success && !outcome.timedOut;
    const rRecall = success ? 1 : 0;
    const precision = outcome.precisionFace ? this.computePrecision(outcome.precisionFace) : undefined;
    const rPrecision = precision?.rPrecision ?? 0.5; // 无证据 → 中性（D3）

    let score: number;
    if (!success) {
      const base = outcome.timedOut ? this.mapping.timeout : this.mapping.failure;
      score = Math.max(-1, base);
    } else {
      score = this.fusion.fuseHarmonic(rRecall, rPrecision);
      // v6.6.0（T3）：verify shaping——只加不减（verifyBonus ≥ 0），先于 clamp；
      // rRecall=0 路径不进 shaping（§5.3 分段一致）；无数据 → verifyBonus 0
      score += this.verifyShapingWeight * verifyBonus(this.verifyDensity(outcome));
    }
    return {
      rRecall,
      rPrecision,
      // 最后统一 clamp [-1,1]（仅 derive2d 新路径；shaping 先于 clamp 见 T3）
      score: round3(Math.min(1, Math.max(-1, score))),
      precision,
    };
  }

  /** Extract the structured signals used inside a FeedbackEntry. */
  signals(outcome: TaskOutcome): DerivedSignals {
    const base: DerivedSignals = {
      success: outcome.success,
      durationMs: outcome.durationMs,
      efficiency: Math.round(this.efficiency(outcome) * 1000) / 1000,
    };
    // 无 precisionFace → 输出与 v6.5.2 逐字节一致（冻结面）
    return outcome.precisionFace
      ? { ...base, precision: this.computePrecision(outcome.precisionFace) }
      : base;
  }

  /**
   * v6.6.0（T3）— §5.2 验证密度（次/分钟）：
   * density = count / max(0.001, durationMs/60000)。metadata.verifyActions 缺失或
   * count 非有限数 → NaN → verifyBonus 天然归 0（无需分支，不虚造）。
   */
  private verifyDensity(outcome: TaskOutcome): number {
    const va = outcome.metadata?.verifyActions;
    const count = va && typeof va === "object" && typeof (va as { count?: unknown }).count === "number"
      ? (va as { count: number }).count
      : Number.NaN;
    const dur = typeof outcome.durationMs === "number" && Number.isFinite(outcome.durationMs)
      ? outcome.durationMs
      : 0;
    return count / Math.max(0.001, dur / 60000);
  }

  /**
   * Precision 子面计算（derive2d 与 signals 共用，公式单写）。
   * diffComponent：testsImproved/(testsImproved+testsRegressed)；分母 0 → 中性 0.5。
   * contractRisk：缺省中性 0.5 + source:"default"；显式则 clamp [0,1] + source:"eva"。
   */
  private computePrecision(p: OutcomePrecisionFace): DerivedSignals["precision"] {
    const denom = p.testsImproved + p.testsRegressed;
    const diffComponent = denom > 0 ? p.testsImproved / denom : 0.5;
    const contractRiskUsed = p.contractRisk !== undefined ? clamp01(p.contractRisk) : 0.5;
    const contractRiskSource = p.contractRisk !== undefined ? "eva" : "default";
    const w = this.precisionContractWeight;
    const rPrecision = round3(w * diffComponent + (1 - w) * contractRiskUsed);
    return { rPrecision, diffComponent, contractRiskUsed, contractRiskSource };
  }
}
