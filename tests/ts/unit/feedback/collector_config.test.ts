/**
 * claw-rl v6.2.0 — Auto-feedback config loading & validation tests
 */
import { describe, it, expect } from "vitest";
import { AutoFeedbackConfigLoader } from "../../../../src/feedback/config.js";
import { DEFAULT_DEDUP_WINDOW_MS, DEFAULT_REWARD_MAPPING } from "../../../../src/feedback/types.js";

describe("AutoFeedbackConfigLoader", () => {
  let loader: AutoFeedbackConfigLoader;
  beforeEach(() => { loader = new AutoFeedbackConfigLoader(); });

  it("loads a full valid config", () => {
    const cfg = loader.load({
      auto_feedback: true,
      feedback: {
        dedupWindowMs: 7200000,
        rewardMapping: { success: 1.5, failure: -1, timeout: -0.5, efficiencyMaxBonus: 0.4 },
      },
    });
    expect(cfg.auto_feedback).toBe(true);
    expect(cfg.feedback.dedupWindowMs).toBe(7200000);
    expect(cfg.feedback.rewardMapping.success).toBe(1.5);
  });

  it("applies defaults for missing values", () => {
    const cfg = loader.load({});
    expect(cfg.auto_feedback).toBe(true);
    expect(cfg.feedback.dedupWindowMs).toBe(DEFAULT_DEDUP_WINDOW_MS);
    expect(cfg.feedback.rewardMapping).toEqual(DEFAULT_REWARD_MAPPING);
  });

  it("handles null/undefined/empty input", () => {
    expect(loader.load(undefined).auto_feedback).toBe(true);
    expect(loader.load(null).feedback.rewardMapping.success).toBe(1.0);
    expect(loader.load("garbage").auto_feedback).toBe(true);
  });

  it("falls back when rewardMapping is malformed", () => {
    const cfg = loader.load({
      auto_feedback: false,
      feedback: { rewardMapping: { success: "nope", failure: null, timeout: undefined } },
    });
    expect(cfg.auto_feedback).toBe(false);
    expect(cfg.feedback.rewardMapping.success).toBe(1.0);
    expect(cfg.feedback.rewardMapping.failure).toBe(-0.5);
  });

  it("clamps efficiencyMaxBonus into [0, 1]", () => {
    const cfg = loader.load({ feedback: { rewardMapping: { efficiencyMaxBonus: 5 } } });
    expect(cfg.feedback.rewardMapping.efficiencyMaxBonus).toBe(1);
  });

  it("normalizes an existing reward mapping", () => {
    const norm = loader.normalizeRewardMapping({ success: 1, failure: -0.5, timeout: -0.3, efficiencyMaxBonus: 9 });
    expect(norm.efficiencyMaxBonus).toBe(1);
  });
});
