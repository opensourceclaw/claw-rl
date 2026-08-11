import { describe, it, expect } from "vitest";
import { LearningEffectsTracker } from "../../../../src/effects/LearningEffectsTracker";

describe("success_rate", () => {
  it("successRate = success/adopt", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("r", true, true);
    t.recordEvaluation("r", true, true);
    t.recordEvaluation("r", true, false);
    expect(t.getEffect("r").successRate).toBeCloseTo(0.667, 2);
  });
  it("no adopt -> successRate=0", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("r", false);
    expect(t.getEffect("r").successRate).toBe(0);
  });
});
