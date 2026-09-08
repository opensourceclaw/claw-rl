/** claw-rl v6.2.0 — Auto-feedback configuration loading & validation */
import { PRECISION_CONTRACT_WEIGHT_DEFAULT, VERIFY_SHAPING_WEIGHT_DEFAULT } from "../reward/constants.js";
import { DEFAULT_DEDUP_WINDOW_MS, DEFAULT_REWARD_MAPPING, type AutoFeedbackConfig, type RewardMapping } from "./types.js";

/**
 * Loads and validates an AutoFeedbackConfig. Missing keys fall back to defaults;
 * invalid values are corrected/rejected so the collector always sees sane input.
 */
export class AutoFeedbackConfigLoader {
  /** Coerce a raw object into a validated AutoFeedbackConfig. */
  load(raw: unknown): AutoFeedbackConfig {
    const src = (raw && typeof raw === "object" ? raw as Record<string, unknown> : {}) as Record<string, unknown>;

    const feedback = (src.feedback && typeof src.feedback === "object")
      ? src.feedback as Record<string, unknown>
      : {};

    const rewardMapping = (feedback.rewardMapping && typeof feedback.rewardMapping === "object")
      ? feedback.rewardMapping as Record<string, unknown>
      : {};

    return {
      auto_feedback: typeof src.auto_feedback === "boolean" ? src.auto_feedback : true,
      feedback: {
        dedupWindowMs: this.positiveNumber(feedback.dedupWindowMs, DEFAULT_DEDUP_WINDOW_MS),
        // v6.6.0（T1）：precision 面权重（bounds [0,1]，不进 RewardMapping——类型正交）
        precisionContractWeight: this.boundedNumber(
          feedback.precisionContractWeight,
          PRECISION_CONTRACT_WEIGHT_DEFAULT,
          0,
          1,
        ),
        // v6.6.0（T3）：verify shaping 权重（bounds [0,1]）
        verifyShapingWeight: this.boundedNumber(
          feedback.verifyShapingWeight,
          VERIFY_SHAPING_WEIGHT_DEFAULT,
          0,
          1,
        ),
        rewardMapping: {
          success: this.number(rewardMapping.success, DEFAULT_REWARD_MAPPING.success),
          failure: this.number(rewardMapping.failure, DEFAULT_REWARD_MAPPING.failure),
          timeout: this.number(rewardMapping.timeout, DEFAULT_REWARD_MAPPING.timeout),
          efficiencyMaxBonus: this.boundedNumber(
            rewardMapping.efficiencyMaxBonus,
            DEFAULT_REWARD_MAPPING.efficiencyMaxBonus,
            0,
            1,
          ),
        },
      },
    };
  }

  /** Validate an existing RewardMapping, replacing out-of-range values. */
  normalizeRewardMapping(mapping: RewardMapping): RewardMapping {
    return {
      success: this.number(mapping.success, DEFAULT_REWARD_MAPPING.success),
      failure: this.number(mapping.failure, DEFAULT_REWARD_MAPPING.failure),
      timeout: this.number(mapping.timeout, DEFAULT_REWARD_MAPPING.timeout),
      efficiencyMaxBonus: this.boundedNumber(
        mapping.efficiencyMaxBonus,
        DEFAULT_REWARD_MAPPING.efficiencyMaxBonus,
        0,
        1,
      ),
    };
  }

  private number(v: unknown, fallback: number): number {
    return typeof v === "number" && Number.isFinite(v) ? v : fallback;
  }

  private positiveNumber(v: unknown, fallback: number): number {
    const n = this.number(v, fallback);
    return n > 0 ? n : fallback;
  }

  private boundedNumber(v: unknown, fallback: number, min: number, max: number): number {
    const n = this.number(v, fallback);
    return Math.min(max, Math.max(min, n));
  }
}
