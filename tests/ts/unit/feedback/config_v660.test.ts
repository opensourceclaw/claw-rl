/**
 * claw-rl v6.6.0 (T1) — AutoFeedbackConfigLoader precisionContractWeight 配置链测试。
 * 既有 collector_config.test.ts 保持零修改（冻结面）；新键独立测试文件。
 */
import { describe, it, expect } from "vitest";
import { AutoFeedbackConfigLoader } from "../../../../src/feedback/config.js";
import { PRECISION_CONTRACT_WEIGHT_DEFAULT } from "../../../../src/reward/constants.js";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import { SignalDeriver } from "../../../../src/reward/SignalDeriver.js";

describe("AutoFeedbackConfigLoader precisionContractWeight (v6.6.0 T1)", () => {
  const loader = new AutoFeedbackConfigLoader();

  it("defaults to 0.3 (PRECISION_CONTRACT_WEIGHT_DEFAULT)", () => {
    const cfg = loader.load({});
    expect(cfg.feedback.precisionContractWeight).toBe(PRECISION_CONTRACT_WEIGHT_DEFAULT);
    expect(cfg.feedback.precisionContractWeight).toBe(0.3);
  });

  it("reads a custom in-range value", () => {
    const cfg = loader.load({ feedback: { precisionContractWeight: 0.7 } });
    expect(cfg.feedback.precisionContractWeight).toBe(0.7);
  });

  it("clamps out-of-range values into [0,1]", () => {
    expect(loader.load({ feedback: { precisionContractWeight: 5 } }).feedback.precisionContractWeight).toBe(1);
    expect(loader.load({ feedback: { precisionContractWeight: -2 } }).feedback.precisionContractWeight).toBe(0);
  });

  it("rejects non-numeric values back to default", () => {
    expect(loader.load({ feedback: { precisionContractWeight: "high" } }).feedback.precisionContractWeight).toBe(0.3);
  });

  it("lives outside rewardMapping (orthogonal key, mapping untouched)", () => {
    const cfg = loader.load({ feedback: { precisionContractWeight: 0.9, rewardMapping: { success: 1.5 } } });
    expect(cfg.feedback.rewardMapping).toEqual({ success: 1.5, failure: -0.5, timeout: -0.3, efficiencyMaxBonus: 0.5 });
  });
});

describe("AutoFeedbackConfigLoader verifyShapingWeight (v6.6.0 T3)", () => {
  const loader = new AutoFeedbackConfigLoader();

  it("defaults to 0.05 (VERIFY_SHAPING_WEIGHT_DEFAULT)", () => {
    expect(loader.load({}).feedback.verifyShapingWeight).toBe(0.05);
  });

  it("reads a custom in-range value", () => {
    expect(loader.load({ feedback: { verifyShapingWeight: 0.2 } }).feedback.verifyShapingWeight).toBe(0.2);
  });

  it("clamps out-of-range values into [0,1]", () => {
    expect(loader.load({ feedback: { verifyShapingWeight: 3 } }).feedback.verifyShapingWeight).toBe(1);
    expect(loader.load({ feedback: { verifyShapingWeight: -1 } }).feedback.verifyShapingWeight).toBe(0);
  });

  it("rejects non-numeric values back to default", () => {
    expect(loader.load({ feedback: { verifyShapingWeight: "high" } }).feedback.verifyShapingWeight).toBe(0.05);
  });

  it("collector-built deriver honors verifyShapingWeight from raw config", () => {
    const collector = new AutoFeedbackCollector({ feedback: { verifyShapingWeight: 0.1 } });
    const r = collector.deriverInstance.derive2d({
      taskId: "t", success: true, durationMs: 60000,
      precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 0 },
      metadata: { verifyActions: { count: 1 } },
    });
    expect(r.score).toBe(0.562); // 0.462 + 0.1·1
  });
});

describe("AutoFeedbackConfigLoader → SignalDeriver 配置透传 (v6.6.0 T1)", () => {
  it("collector-built deriver honors precisionContractWeight from raw config", () => {
    const collector = new AutoFeedbackCollector({ feedback: { precisionContractWeight: 0.8 } });
    const r = collector.deriverInstance.derive2d({
      taskId: "t", success: true, durationMs: 60000,
      precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 0 },
    });
    // w=0.8: 0.8·1 + 0.2·0 = 0.8
    expect(r.rPrecision).toBe(0.8);
  });

  it("default config → deriver weight 0.3 (collector-constructed deriver)", () => {
    const collector = new AutoFeedbackCollector();
    expect(collector.deriverInstance).toBeInstanceOf(SignalDeriver);
    const r = collector.deriverInstance.derive2d({
      taskId: "t", success: true, durationMs: 60000,
      precisionFace: { testsImproved: 1, testsRegressed: 0, contractRisk: 0 },
    });
    expect(r.rPrecision).toBe(0.3);
  });
});
