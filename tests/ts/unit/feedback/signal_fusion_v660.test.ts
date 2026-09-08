/**
 * claw-rl v6.6.0 (T1) — SignalFusion src 类：fuseHarmonic（新）与 fuse（冻结面）测试。
 * 注意：tests/ts/unit/core/signal_fusion.test.ts 是本地重复桩类，非 src 消费面
 * （v5 遗留，不在本版清理范围）；本文件直接 import src。
 */
import { describe, it, expect } from "vitest";
import { SignalFusion } from "../../../../src/feedback/signal_fusion.js";

describe("SignalFusion.fuseHarmonic (v6.6.0 T1)", () => {
  const f = new SignalFusion();

  it("vetoes zero: either input <= 0 → 0", () => {
    expect(f.fuseHarmonic(0, 0.5)).toBe(0);
    expect(f.fuseHarmonic(0.5, 0)).toBe(0);
    expect(f.fuseHarmonic(0, 0)).toBe(0);
  });

  it("vetoes non-positive inputs", () => {
    expect(f.fuseHarmonic(-0.2, 0.5)).toBe(0);
    expect(f.fuseHarmonic(0.5, -0.2)).toBe(0);
  });

  it("is symmetric (F1 semantics)", () => {
    expect(f.fuseHarmonic(0.3, 0.7)).toBeCloseTo(f.fuseHarmonic(0.7, 0.3), 10);
  });

  it("equal inputs → same value", () => {
    expect(f.fuseHarmonic(0.5, 0.5)).toBe(0.5);
    expect(f.fuseHarmonic(1, 1)).toBe(1);
  });

  it("harmonic mean of 0.5 and 1 → 2/3", () => {
    expect(f.fuseHarmonic(0.5, 1)).toBeCloseTo(2 / 3, 10);
  });

  it("lives in [0, 1] for in-domain inputs", () => {
    for (const [a, b] of [[1, 1], [1, 0.3], [0.9, 0.1], [0.65, 1]]) {
      const v = f.fuseHarmonic(a, b);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe("SignalFusion.fuse (v6.5.2 冻结面)", () => {
  const f = new SignalFusion();

  it("arithmetic mean preserved", () => {
    expect(f.fuse([{ source: "a", value: 1 }, { source: "b", value: 0.5 }, { source: "c", value: 0 }])).toBe(0.5);
  });

  it("empty list → 0", () => {
    expect(f.fuse([])).toBe(0);
  });
});
