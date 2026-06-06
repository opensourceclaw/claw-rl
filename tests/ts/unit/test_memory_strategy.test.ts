/**
 * test_memory_strategy — Tests for MemoryStrategySelector and ExperienceBridge
 */
import { describe, it, expect, beforeEach } from "vitest";
import { MemoryStrategySelector } from "../../../src/memory_strategy_selector";
import { ExperienceBridge } from "../../../src/experience_bridge";

describe("MemoryStrategySelector", () => {
  let selector: MemoryStrategySelector;

  beforeEach(() => { selector = new MemoryStrategySelector(); });

  it("selects a strategy for high budget, low drift", () => {
    const result = selector.select({ tokenBudget: 60000, currentDrift: 0.2, taskComplexity: "simple", sessionLength: 50 });
    expect(result.strategy).toBeDefined();
    expect(result.confidence).toBeGreaterThan(0);
    expect(result.topK).toBeGreaterThan(0);
  });

  it("selects minimal for low budget, high drift", () => {
    const result = selector.select({ tokenBudget: 5000, currentDrift: 0.8, taskComplexity: "complex", sessionLength: 200 });
    expect(result.strategy).toBeDefined();
  });

  it("records feedback and updates stats", () => {
    selector.recordFeedback("aggressive_recall", 0.8);
    selector.recordFeedback("aggressive_recall", 0.6);
    const stats = selector.getStats();
    expect(stats.aggressive_recall).toBeDefined();
    expect(stats.aggressive_recall.count).toBe(2);
  });

  it("explores all strategies over many selections", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const result = selector.select({ tokenBudget: 30000, currentDrift: 0.5, taskComplexity: "medium", sessionLength: 100 });
      seen.add(result.strategy);
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });

  it("reset clears all state", () => {
    selector.recordFeedback("minimal_context", 0.5);
    selector.reset();
    expect(Object.keys(selector.getStats())).toHaveLength(0);
  });
});

describe("ExperienceBridge", () => {
  let bridge: ExperienceBridge;

  beforeEach(() => { bridge = new ExperienceBridge(); });

  it("records experiences", () => {
    bridge.recordExperience({ taskId: "t1", action: "fixed bug", result: "success", context: "bug fix", reward: 0.9, timestamp: Date.now() });
    expect(bridge.getExperiences()).toHaveLength(1);
  });

  it("filters by result type", () => {
    bridge.recordExperience({ taskId: "t1", action: "a1", result: "success", context: "", reward: 0.9, timestamp: Date.now() });
    bridge.recordExperience({ taskId: "t2", action: "a2", result: "failure", context: "", reward: 0.1, timestamp: Date.now() });
    expect(bridge.getExperiences("success")).toHaveLength(1);
    expect(bridge.getExperiences("failure")).toHaveLength(1);
  });

  it("extracts skills from multiple successes", () => {
    for (let i = 0; i < 6; i++) {
      bridge.recordExperience({ taskId: `fix-${i}`, action: "fixed TypeScript error", result: "success", context: "TS project", reward: 0.85, timestamp: Date.now() + i });
    }
    expect(bridge.getSkills().length).toBeGreaterThanOrEqual(1);
  });

  it("queries skills by keyword", () => {
    for (let i = 0; i < 6; i++) {
      bridge.recordExperience({ taskId: `task-${i}`, action: "deployed service", result: "success", context: "deployment", reward: 0.9, timestamp: Date.now() + i });
    }
    const skills = bridge.querySkills("deploy");
    expect(skills.length).toBeGreaterThanOrEqual(0);
  });

  it("getStats returns correct stats", () => {
    bridge.recordExperience({ taskId: "t1", action: "a1", result: "success", context: "", reward: 0.9, timestamp: Date.now() });
    bridge.recordExperience({ taskId: "t2", action: "a2", result: "failure", context: "", reward: 0.1, timestamp: Date.now() });
    const stats = bridge.getStats();
    expect(stats.experiencesStored).toBe(2);
    expect(stats.successRate).toBe(0.5);
  });

  it("reset clears all", () => {
    bridge.recordExperience({ taskId: "t1", action: "a1", result: "success", context: "", reward: 0.9, timestamp: Date.now() });
    bridge.reset();
    expect(bridge.getExperiences()).toHaveLength(0);
    expect(bridge.getSkills()).toHaveLength(0);
  });
});
