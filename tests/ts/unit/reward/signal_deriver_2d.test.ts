/**
 * claw-rl v6.6.0 (T1) — SignalDeriver.derive2d() 二维 reward 面测试
 * 裁决 #1 方案 A 分段语义：失败/超时保留旧惩罚不进调和；成功面调和打折。
 * 数值锚点先经浮点验算（见测试注释），全部输出 round 3 位。
 */
import { describe, it, expect } from "vitest";
import { SignalDeriver, DEFAULT_EFFICIENCY_BASELINE_MS } from "../../../../src/reward/SignalDeriver.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

const BASELINE = DEFAULT_EFFICIENCY_BASELINE_MS;

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return { taskId: "t", success: true, durationMs: BASELINE, ...partial };
}

describe("SignalDeriver.derive2d (v6.6.0 T1)", () => {
  const deriver = new SignalDeriver();

  describe("rRecall / rPrecision 面", () => {
    it("rRecall = 1 for success, 0 for failure/timeout", () => {
      expect(deriver.derive2d(outcome()).rRecall).toBe(1);
      expect(deriver.derive2d(outcome({ success: false })).rRecall).toBe(0);
      expect(deriver.derive2d(outcome({ timedOut: true })).rRecall).toBe(0);
    });

    it("timedOut wins over success:true", () => {
      const r = deriver.derive2d(outcome({ success: true, timedOut: true }));
      expect(r.rRecall).toBe(0);
      expect(r.score).toBe(-0.3);
    });

    it("no precisionFace → neutral rPrecision 0.5 (no evidence ≠ zero, D3)", () => {
      expect(deriver.derive2d(outcome()).rPrecision).toBe(0.5);
    });

    it("diffComponent = improved / (improved+regressed)", () => {
      const r = deriver.derive2d(outcome({ precisionFace: { testsImproved: 3, testsRegressed: 1 } }));
      expect(r.precision!.diffComponent).toBe(0.75); // 3/4 精确可表示
    });

    it("zero test delta → neutral diffComponent 0.5", () => {
      const r = deriver.derive2d(outcome({ precisionFace: { testsImproved: 0, testsRegressed: 0 } }));
      expect(r.precision!.diffComponent).toBe(0.5);
    });

    it("contractRisk absent → default 0.5 with source 'default'", () => {
      const r = deriver.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 0 } }));
      expect(r.precision!.contractRiskUsed).toBe(0.5);
      expect(r.precision!.contractRiskSource).toBe("default");
    });

    it("contractRisk present → source 'eva'", () => {
      const r = deriver.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 0.8 } }));
      expect(r.precision!.contractRiskSource).toBe("eva");
      expect(r.precision!.contractRiskUsed).toBe(0.8);
    });

    it("out-of-range contractRisk clamps into [0,1]", () => {
      const high = deriver.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 5 } }));
      const low = deriver.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: -3 } }));
      expect(high.precision!.contractRiskUsed).toBe(1);
      expect(low.precision!.contractRiskUsed).toBe(0);
    });

    it("rPrecision = 0.3·diffComponent + 0.7·contractRisk (default weight)", () => {
      const r = deriver.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 0 } }));
      expect(r.rPrecision).toBe(0.3); // 0.3·1 + 0.7·0
    });
  });

  describe("score — 成功面（调和打折）", () => {
    it("perfect precision (diff 1, risk 1) → 1.0", () => {
      const r = deriver.derive2d(outcome({
        precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 1 },
      }));
      expect(r.score).toBe(1.0);
    });

    it("no precisionFace → score = harmonic(1, 0.5) = 0.667", () => {
      expect(deriver.derive2d(outcome()).score).toBe(0.667);
    });

    it("success but regressed → reward discounted below 1 (regression not masked by success)", () => {
      const r = deriver.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 2 } }));
      // diff 1/3 → rP 0.45 → harmonic 0.621
      expect(r.score).toBe(0.621);
      expect(r.score).toBeLessThan(1.0);
      expect(r.score).toBeGreaterThan(0);
    });

    it("success with zero quality (diff 0 risk 0) → veto to 0", () => {
      const r = deriver.derive2d(outcome({
        precisionFace: { testsImproved: 0, testsRegressed: 1, contractRisk: 0 },
      }));
      expect(r.score).toBe(0);
    });

    it("time efficiency does not enter the harmonic semantics (fast success caps at 1.0)", () => {
      const r = deriver.derive2d(outcome({
        durationMs: 0, // 最快
        precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 1 },
      }));
      expect(r.score).toBe(1.0); // 而非旧 derive 的 1.5 上界
    });
  });

  describe("score — 失败面（方案 A：保留旧惩罚，不进调和）", () => {
    it("failure → -0.5, identical to frozen derive()", () => {
      const o = outcome({ success: false });
      expect(deriver.derive2d(o).score).toBe(deriver.derive(o));
      expect(deriver.derive2d(o).score).toBe(-0.5);
    });

    it("timeout → -0.3, identical to frozen derive()", () => {
      const o = outcome({ timedOut: true });
      expect(deriver.derive2d(o).score).toBe(deriver.derive(o));
    });

    it("failure with a precisionFace still stays at the failure penalty (no harmonic dilution)", () => {
      const o = outcome({ success: false, precisionFace: { testsImproved: 2, testsRegressed: 0, contractRisk: 1 } });
      expect(deriver.derive2d(o).score).toBe(-0.5);
    });

    it("extreme failure mapping clamps at -1 (floor preserved)", () => {
      const d = new SignalDeriver({ failure: -2.0 });
      expect(d.derive2d(outcome({ success: false })).score).toBe(-1);
    });

    it("custom success mapping does not rescale derive2d's domain (reward re-based to [-1,1])", () => {
      const d = new SignalDeriver({ success: 2.0 });
      const r = d.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 1 } }));
      expect(r.score).toBe(1.0); // 而非 2.0——derive2d 域为 [-1,1]（裁决 #3）
    });
  });

  describe("precisionContractWeight 配置", () => {
    it("custom weight reshapes rPrecision", () => {
      const d = new SignalDeriver({ precisionContractWeight: 0.5 });
      const r = d.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 0 } }));
      // 0.5·1 + 0.5·0.5 = 0.75
      expect(r.rPrecision).toBe(0.75);
      expect(r.score).toBeLessThan(1.0);
    });

    it("weight clamps into [0,1]", () => {
      const over = new SignalDeriver({ precisionContractWeight: 5 });
      const under = new SignalDeriver({ precisionContractWeight: -1 });
      const f = { testsImproved: 1, testsRegressed: 0, contractRisk: 0 } as const;
      expect(over.derive2d(outcome({ precisionFace: f })).rPrecision).toBe(1); // w=1 → diff
      expect(under.derive2d(outcome({ precisionFace: f })).rPrecision).toBe(0); // w=0 → risk
    });
  });

  describe("precision 子面返回", () => {
    it("precision undefined when outcome has no precisionFace", () => {
      const r = deriver.derive2d(outcome());
      expect(r.precision).toBeUndefined();
      expect(r.rPrecision).toBe(0.5); // rPrecision 面仍返回（审计）
    });

    it("full sub-face when precisionFace present", () => {
      const r = deriver.derive2d(outcome({ precisionFace: { testsImproved: 1, testsRegressed: 1, contractRisk: 0.5 } }));
      expect(r.precision).toEqual({
        rPrecision: 0.5, // 0.3·0.5 + 0.7·0.5
        diffComponent: 0.5,
        contractRiskUsed: 0.5,
        contractRiskSource: "eva",
      });
    });
  });
});

describe("SignalDeriver.derive2d verify shaping (v6.6.0 T3)", () => {
  const deriver = new SignalDeriver();
  // base：success + diff 1 / risk 0 → rPrecision 0.3 → score 0.462（无 shaping）
  const lowPrecision = {
    precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 0 },
  } as const;
  const verifyAt = (count: number, durationMs = 60000): Partial<TaskOutcome> => ({
    metadata: { verifyActions: { count } },
    durationMs,
  });

  it("shaping lifts a successful task at target density (0.462 + 0.05·1 = 0.512)", () => {
    const r = deriver.derive2d(outcome({ ...lowPrecision, ...verifyAt(1) }));
    expect(r.score).toBe(0.512);
  });

  it("no verifyActions data → shaping 0 (reward identical to unshaped path)", () => {
    const plain = deriver.derive2d(outcome(lowPrecision));
    expect(plain.score).toBe(0.462);
    expect(deriver.derive2d(outcome({ ...lowPrecision, metadata: {} })).score).toBe(0.462);
  });

  it("count 0 → shaping 0", () => {
    expect(deriver.derive2d(outcome({ ...lowPrecision, ...verifyAt(0) })).score).toBe(0.462);
  });

  it("non-numeric count → shaping 0 (never guesses)", () => {
    const r = deriver.derive2d(outcome({
      ...lowPrecision,
      metadata: { verifyActions: { count: "many" } },
    }));
    expect(r.score).toBe(0.462);
  });

  it("overloaded density (6/min ≥ cap 3) → bonus collapses to 0", () => {
    expect(deriver.derive2d(outcome({ ...lowPrecision, ...verifyAt(6) })).score).toBe(0.462);
  });

  it("very fast task with count 1 (60/min) is overloaded → 0", () => {
    expect(deriver.derive2d(outcome({ ...lowPrecision, ...verifyAt(1, 1000) })).score).toBe(0.462);
  });

  it("half-target density (count 1 @2min = 0.5/min) → half bonus: 0.462 + 0.05·0.5 = 0.487", () => {
    const r = deriver.derive2d(outcome({ ...lowPrecision, ...verifyAt(1, 120000) }));
    expect(r.score).toBe(0.487);
  });

  it("total reward clamps at 1.0 even at perfect precision + full bonus", () => {
    const r = deriver.derive2d(outcome({
      precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 1 },
      ...verifyAt(1),
    }));
    expect(r.score).toBe(1.0); // 1 + 0.05 → clamp 1（对称 clamp 仅 derive2d 新路径，裁决 #3）
  });

  it("failure face never receives shaping (rRecall=0 path)", () => {
    const o = outcome({ success: false, ...verifyAt(1) });
    expect(deriver.derive2d(o).score).toBe(-0.5);
  });

  it("timeout face never receives shaping", () => {
    const o = outcome({ timedOut: true, ...verifyAt(1) });
    expect(deriver.derive2d(o).score).toBe(-0.3);
  });

  it("custom verifyShapingWeight scales the bonus", () => {
    const d = new SignalDeriver({ verifyShapingWeight: 0.1 });
    const r = d.derive2d(outcome({ ...lowPrecision, ...verifyAt(1) }));
    expect(r.score).toBe(0.562); // 0.462 + 0.1·1
  });

  it("out-of-range verifyShapingWeight clamps into [0,1]", () => {
    const over = new SignalDeriver({ verifyShapingWeight: 5 });
    const perfect = { precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 1 } } as const;
    // w=1：1 + 1·1 → clamp 1.0
    expect(over.derive2d(outcome({ ...perfect, ...verifyAt(1) })).score).toBe(1.0);
  });

  it("shaping applies on top of the neutral no-face success score", () => {
    const r = deriver.derive2d(outcome({ ...verifyAt(1) }));
    expect(r.score).toBe(0.717); // harmonic(1,0.5)=0.667 + 0.05
  });
});

describe("SignalDeriver.signals precision 子面 (v6.6.0 T1)", () => {
  const deriver = new SignalDeriver();

  it("no precisionFace → output identical to v6.5.2 (frozen surface)", () => {
    const s = deriver.signals(outcome({ durationMs: BASELINE / 2 }));
    expect(s).toEqual({ success: true, durationMs: BASELINE / 2, efficiency: 0.5 });
    expect(s).not.toHaveProperty("precision");
  });

  it("precisionFace present → attaches sub-face with source marker", () => {
    const s = deriver.signals(outcome({
      precisionFace: { testsImproved: 1, testsRegressed: 0 },
    }));
    expect(s.precision).toEqual({
      rPrecision: 0.65, // 0.3·1 + 0.7·0.5
      diffComponent: 1,
      contractRiskUsed: 0.5,
      contractRiskSource: "default",
    });
  });
});
