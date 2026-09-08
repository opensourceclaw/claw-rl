/**
 * claw-rl v6.6.0 (T2) — PolicyUpdater.applyAttribution（§4.5，裁决 #6）
 * delta 规则与 update() 同款但带 Math.max(0, ·) 保底；update() 语义冻结不动。
 */
import { describe, it, expect } from "vitest";
import { PolicyUpdater, type Policy } from "../../../../src/learning-loop/policy-updater.js";
import type { AttributionRecord } from "../../../../src/feedback/retro_attribution.js";

function policy(weights: Record<string, number> = {}): Policy {
  return { weights: { ...weights }, updatedAt: 0 };
}

function record(partial: Partial<AttributionRecord> = {}): AttributionRecord {
  return {
    regressionEventId: "evt-1",
    downstreamTaskId: "task-x",
    regressedCount: 2,
    upstreamNodeId: "decision-d1",
    lineageEdges: [],
    discount: 0.5,
    penalty: -0.1,
    recordedAt: 1720000000000,
    ...partial,
  };
}

describe("PolicyUpdater.applyAttribution (v6.6.0 T2)", () => {
  const updater = new PolicyUpdater();

  it("applies the same delta rule as update() with penalty as target", () => {
    const p = policy({ "decision-d1": 0.5 });
    const applied = updater.applyAttribution(p, [record()]);
    expect(applied).toBe(1);
    // 0.5 + 0.1·(-0.1 - 0.5) = 0.44
    expect(p.weights["decision-d1"]).toBeCloseTo(0.44, 10);
    expect(p.updatedAt).toBeGreaterThan(0);
  });

  it("floors at 0 (Math.max(0, ·) guard, ruling #6)", () => {
    const p = policy({ "decision-d1": 0.05 });
    updater.applyAttribution(p, [record({ penalty: -0.5 })]);
    // 0.05 + 0.1·(-0.5 - 0.05) = -0.005 → clamp 0
    expect(p.weights["decision-d1"]).toBe(0);
  });

  it("normal decay stays above zero for small penalties", () => {
    const p = policy({ "decision-d1": 0.9 });
    updater.applyAttribution(p, [record({ penalty: -0.1 })]);
    // 0.9 + 0.1·(-0.1 - 0.9) = 0.8
    expect(p.weights["decision-d1"]).toBeCloseTo(0.8, 10);
  });

  it("prefers upstreamAction over upstreamNodeId as the decision-point key", () => {
    const p = policy({ "action-x": 0.5, "decision-d1": 0.5 });
    updater.applyAttribution(p, [record({ upstreamAction: "action-x" })]);
    expect(p.weights["action-x"]).toBeCloseTo(0.44, 10);
    expect(p.weights["decision-d1"]).toBe(0.5); // untouched
  });

  it("falls back to upstreamNodeId when upstreamAction is absent", () => {
    const p = policy();
    updater.applyAttribution(p, [record()]); // no upstreamAction
    expect(p.weights["decision-d1"]).toBeCloseTo(0.5 + 0.1 * (-0.1 - 0.5), 10); // 0.44（缺省 0.5 起步）
  });

  it("skips records with neither key", () => {
    const p = policy();
    const applied = updater.applyAttribution(p, [record({ upstreamNodeId: "", upstreamAction: "" })]);
    expect(applied).toBe(0);
    expect(Object.keys(p.weights)).toHaveLength(0);
  });

  it("does not dedupe (idempotency is caller's duty — store dedupes)", () => {
    const p = policy({ "decision-d1": 0.5 });
    updater.applyAttribution(p, [record(), record()]);
    // 两条同 eventId 记录照实折算两次（store 已去重，这里锁定调用方职责语义）：
    // 0.5 → 0.44 → 0.386（delta 逐轮收敛，非线性）
    expect(p.weights["decision-d1"]).toBeCloseTo(0.386, 10);
  });

  it("empty records → no-op returning 0", () => {
    const p = policy();
    expect(updater.applyAttribution(p, [])).toBe(0);
    expect(p.updatedAt).toBe(0);
  });

  it("returns the number of applied records", () => {
    const p = policy();
    expect(updater.applyAttribution(p, [record({ regressionEventId: "a" }), record({ regressionEventId: "b" }), record({ upstreamNodeId: "", upstreamAction: "" })])).toBe(2);
  });
});

describe("PolicyUpdater.update 冻结面（v6.5.2 语义不动）", () => {
  const updater = new PolicyUpdater();

  it("update() keeps the bare delta — weights may go negative (no floor)", () => {
    const p = policy({ a: 0.5 });
    updater.update(p, "a", -2);
    updater.update(p, "a", -2);
    updater.update(p, "a", -2);
    expect(p.weights["a"]).toBeLessThan(0); // 0.5 → 0.25 → 0.025 → -0.1775（无保底）
  });
});
