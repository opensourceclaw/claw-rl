import { describe, it, expect } from "vitest";
import { LearningEffectsTracker } from "../../../../src/effects/LearningEffectsTracker";

describe("edge_cases", () => {
  it("no records -> getAllEffects returns empty array", () => {
    expect(new LearningEffectsTracker().getAllEffects()).toEqual([]);
  });
  it("unknown ruleId -> zeros", () => {
    const e = new LearningEffectsTracker().getEffect("nonexistent");
    expect(e.adoptionCount).toBe(0);
    expect(e.successRate).toBe(0);
  });
});
