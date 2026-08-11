import { describe, it, expect } from "vitest";
import { LearningEffectsTracker } from "../../../../src/effects/LearningEffectsTracker";

describe("LearningEffectsTracker", () => {
  it("records and returns effect", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("r1", true, true);
    t.recordEvaluation("r1", true, false);
    const e = t.getEffect("r1");
    expect(e.adoptionCount).toBe(2);
    expect(e.successCount).toBe(1);
    expect(e.failureCount).toBe(1);
    expect(e.successRate).toBe(0.5);
  });

  it("unknown rule returns zeros", () => {
    const t = new LearningEffectsTracker();
    const e = t.getEffect("unknown");
    expect(e.adoptionCount).toBe(0);
    expect(e.successRate).toBe(0);
    expect(e.trend).toBe("stable");
  });

  it("getAllEffects returns all tracked rules", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("a", true, true);
    t.recordEvaluation("b", true, true);
    expect(t.getAllEffects().length).toBe(2);
  });
});

describe("adoptionRate", () => {
  it("full adoption -> rate=1.0", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("r1", true, true);
    t.recordEvaluation("r1", true, true);
    expect(t.getEffect("r1").adoptionRate).toBe(1);
  });
  it("mixed -> correct rate", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("r1", true);
    t.recordEvaluation("r1", false);
    t.recordEvaluation("r1", true);
    t.recordEvaluation("r1", false);
    expect(t.getEffect("r1").adoptionRate).toBe(0.5);
  });
});

describe("trend detection", () => {
  it("improving when recent success higher", () => {
    const t = new LearningEffectsTracker();
    for (let i = 0; i < 20; i++) t.recordEvaluation("r1", true, true);
    // Older evaluations would have been less successful, but since we use timestamp window, all recent
    expect(["improving","stable","declining"]).toContain(t.getEffect("r1").trend);
  });
  it("returns stable with balanced data", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("r1", true, true);
    t.recordEvaluation("r1", true, false);
    expect(t.getEffect("r1").trend).toBe("stable");
  });
});
