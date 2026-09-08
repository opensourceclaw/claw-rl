/**
 * claw-rl v6.6.0 (T3) — verifyBonus 分段线性单峰测试（§5.1）
 * 锚点：verifyBonus(target)=1；verifyBonus(0)=0；verifyBonus(cap)=0；
 * verifyBonus(target/2)=0.5；verifyBonus(2·target)∈(0,1) 且 <1。
 */
import { describe, it, expect } from "vitest";
import { verifyBonus } from "../../../../src/reward/verify-shaping.js";
import {
  VERIFY_BONUS_HARD_CAP_MULTIPLIER,
  VERIFY_BONUS_TARGET_DENSITY,
  VERIFY_SHAPING_WEIGHT_DEFAULT,
} from "../../../../src/reward/constants.js";

const TARGET = VERIFY_BONUS_TARGET_DENSITY;      // 1.0
const CAP = TARGET * VERIFY_BONUS_HARD_CAP_MULTIPLIER; // 3.0

describe("verifyBonus (v6.6.0 T3)", () => {
  it("peaks at 1.0 on the target density", () => {
    expect(verifyBonus(TARGET)).toBe(1);
  });

  it("is 0 at density 0 (no verification)", () => {
    expect(verifyBonus(0)).toBe(0);
  });

  it("is 0 at the hard cap (verification overload)", () => {
    expect(verifyBonus(CAP)).toBe(0);
    expect(verifyBonus(CAP + 0.001)).toBe(0);
  });

  it("rises linearly to target: half target → 0.5", () => {
    expect(verifyBonus(TARGET / 2)).toBe(0.5);
  });

  it("falls linearly past target: 2×target ∈ (0,1) and < 1", () => {
    const v = verifyBonus(2 * TARGET);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
    expect(v).toBe(0.5); // 1 - (2-1)/(3-1)
  });

  it("mid down-slope: 1.5×target → 0.75", () => {
    expect(verifyBonus(1.5 * TARGET)).toBe(0.75);
  });

  it("is 0 for negative density (no guess)", () => {
    expect(verifyBonus(-1)).toBe(0);
  });

  it("is 0 for non-finite density", () => {
    expect(verifyBonus(Number.NaN)).toBe(0);
    expect(verifyBonus(Infinity)).toBe(0);
  });

  it("constants match design defaults (待校准标注)", () => {
    expect(TARGET).toBe(1.0);
    expect(CAP).toBe(3.0);
    expect(VERIFY_SHAPING_WEIGHT_DEFAULT).toBe(0.05);
  });
});
