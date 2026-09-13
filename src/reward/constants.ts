/**
 * claw-rl v6.6.0 — reward-path constants hub.
 * T1-T3 全部可调常量集中于此。标注「待校准」的值为论文 Fig 15/16 定性依据
 * （甜蜜点：适中验证密度最佳），具体取值实现阶段用真实分布校准。
 */
/** 已定（T1）：diffComponent 与 contractRisk 的合成权重 [0,1] */
export const PRECISION_CONTRACT_WEIGHT_DEFAULT = 0.3;
/** 已定（T3，保守）：verify shaping 在成功面上的可加权重上限 */
export const VERIFY_SHAPING_WEIGHT_DEFAULT = 0.05;
/** 待校准*（T3）：目标验证密度（次/分钟） */
export const VERIFY_BONUS_TARGET_DENSITY = 1.0;
/** 待校准*（T3）：密度超过 target × 3 → 归零（过度验证区） */
export const VERIFY_BONUS_HARD_CAP_MULTIPLIER = 3;
/** 已定（T2）：回归归因单跳距离衰减 */
export const REGRESSION_DISCOUNT_DEFAULT = 0.5;
/** 待校准*（T2）：单条回归惩罚量级（× regressed 计数）——与 failure=-0.5 同尺度内 */
export const REGRESSION_PENALTY_UNIT = 0.1;
/** 已定（v6.7.0 T1）：多跳链批级惩罚封顶倍数（× UNIT × regressedCount）。默认截断
 * （maxUpstream 3 / discount 0.5）下自然和 < 1×，本 cap 防参数组合（maxUpstream 调大 +
 * discount→1）无界放大；2× 保证 testsRegressed ≤ 2 时总量 ≤ 0.4，不压过 failure=-0.5。 */
export const REGRESSION_BATCH_PENALTY_CAP_MULTIPLIER = 2;
