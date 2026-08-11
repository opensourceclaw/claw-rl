import { describe, it, expect } from "vitest";
import { LearningEffectsTracker } from "../../../../src/effects/LearningEffectsTracker";

describe("adoption_rate", () => {
  it("all adopted -> rate=1", () => {
    const t = new LearningEffectsTracker();
    for (let i = 0; i < 5; i++) t.recordEvaluation("r", true);
    expect(t.getEffect("r").adoptionRate).toBe(1);
  });
  it("none adopted -> rate=0", () => {
    const t = new LearningEffectsTracker();
    for (let i = 0; i < 5; i++) t.recordEvaluation("r", false);
    expect(t.getEffect("r").adoptionRate).toBe(0);
  });
  it("mixed -> correct ratio", () => {
    const t = new LearningEffectsTracker();
    t.recordEvaluation("r", true);
    t.recordEvaluation("r", true);
    t.recordEvaluation("r", false);
    expect(t.getEffect("r").adoptionRate).toBeCloseTo(0.667, 2);
  });
});
