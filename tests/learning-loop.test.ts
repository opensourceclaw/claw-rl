import { describe, it, expect } from "vitest";
import { ExperienceCollector } from "../src/learning-loop/experience-collector";
import { PolicyUpdater } from "../src/learning-loop/policy-updater";
import { EvaluationLoop } from "../src/learning-loop/evaluation-loop";

describe("ExperienceCollector", () => {
  it("collects and retrieves by task", () => {
    const c = new ExperienceCollector();
    c.collect("task1", "actionA", 0.8);
    expect(c.getByTask("task1")).toHaveLength(1);
  });
});
describe("PolicyUpdater", () => {
  it("updates policy weight", () => {
    const p = new PolicyUpdater();
    const policy = { weights: {}, updatedAt: 0 };
    p.update(policy, "a", 0.9);
    expect(policy.weights["a"]).toBeGreaterThan(0.5);
  });
});
describe("EvaluationLoop", () => {
  it("runs rounds and updates policy", () => {
    const loop = new EvaluationLoop();
    const policy = loop.run({ weights: {}, updatedAt: 0 }, 3);
    expect(Object.keys(policy.weights).length).toBeGreaterThan(0);
  });
});
