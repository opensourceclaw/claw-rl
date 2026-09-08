/**
 * claw-rl v6.6.0 (T3) — verify shaping：分段线性单峰函数（§5.1）
 *
 * 论文 Fig 15/16 定性依据：适中验证密度最佳——过低（无验证）与过高
 * （验证过载）都低于峰值。0 处 0，线性升到 target 峰值 1，过 target
 * 线性降到 target×3 处 0；密度非法/缺失 → 0（不猜，计划 §5.7）。
 *
 * 参数集中 src/reward/constants.ts（待校准标注），此处只读消费。
 */
import { VERIFY_BONUS_HARD_CAP_MULTIPLIER, VERIFY_BONUS_TARGET_DENSITY } from "./constants.js";

export function verifyBonus(density: number): number {
  if (!Number.isFinite(density) || density <= 0) return 0;
  const target = VERIFY_BONUS_TARGET_DENSITY;
  const cap = target * VERIFY_BONUS_HARD_CAP_MULTIPLIER;
  if (density >= cap) return 0;
  if (density <= target) return density / target;              // 升段 [0,1]
  return 1 - (density - target) / (cap - target);              // 降段 [0,1)
}
