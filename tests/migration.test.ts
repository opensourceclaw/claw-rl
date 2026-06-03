import { describe, it, expect } from "vitest";
import { QualityEvaluator } from "../src/experience/quality_evaluator";
import { ContextLearner } from "../src/context/context_learner";

describe("QualityEvaluator", () => {
  it("scores high quality experience", () => {
    const e = new QualityEvaluator(0.3);
    const r = e.evaluate({ reward: 0.9, content: "good enough content" });
    expect(r.isQuality).toBe(true);
    expect(r.score).toBeGreaterThan(0);
  });

  it("rejects low quality", () => {
    const e = new QualityEvaluator(0.8);
    const r = e.evaluate({ reward: 0.1, content: "x" });
    expect(r.isQuality).toBe(false);
  });
});

describe("ContextLearner", () => {
  it("records and recommends", () => {
    const cl = new ContextLearner();
    cl.record({ timestamp: "", timeOfDay: "morning", dayOfWeek: "", emotion: "calm", situation: "" }, "read docs", true);
    cl.record({ timestamp: "", timeOfDay: "morning", dayOfWeek: "", emotion: "calm", situation: "" }, "read docs", true);
    cl.record({ timestamp: "", timeOfDay: "evening", dayOfWeek: "", emotion: "tired", situation: "" }, "rest", false);

    const rec = cl.recommend({ timeOfDay: "morning" });
    expect(rec).not.toBeNull();
    expect(rec!.action).toBe("read docs");

    expect(cl.patternCount).toBe(2);
  });
});
