// Copyright 2026 OpenSourceClaw Contributors
import { describe, it, expect } from "vitest";
import { ThompsonSampling, ThompsonArm } from "../src/mab/thompson";
import { EpsilonGreedy } from "../src/mab/epsilon_greedy";
import { RuleEngine } from "../src/rules/rule_engine";

describe("Thompson Sampling", () => {
  it("selects arm with higher success rate over time", () => {
    const ts = new ThompsonSampling(["A", "B"]);
    // Feed biased data: A wins 9/10, B wins 1/10
    for (let i = 0; i < 20; i++) {
      ts.update("A", true);
      ts.update("B", i < 2);
    }
    const stats = ts.getStats();
    expect(stats["A"].rate).toBeGreaterThan(stats["B"].rate);
  });

  it("returns valid sample from arm", () => {
    const arm = new ThompsonArm("test", 5, 2);
    const s = arm.getSample();
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(1);
  });

  it("tracks success and total counts", () => {
    const ts = new ThompsonSampling(["X"]);
    ts.update("X", true);
    ts.update("X", false);
    ts.update("X", true);
    const stats = ts.getStats();
    expect(stats["X"].success).toBe(2);
    expect(stats["X"].total).toBe(3);
  });
});

describe("Epsilon-Greedy", () => {
  it("exploits best arm most of the time", () => {
    const eg = new EpsilonGreedy(["C", "D"], 0);
    eg.update("C", true);
    eg.update("C", true);
    eg.update("D", false);
    expect(eg.select()).toBe("C");
  });

  it("tracks attempts per arm", () => {
    const eg = new EpsilonGreedy(["X", "Y"]);
    eg.update("X", true);
    eg.update("X", false);
    eg.update("Y", true);
    const stats = eg.getStats();
    expect(stats["X"].attempts).toBe(2);
    expect(stats["Y"].attempts).toBe(1);
  });
});

describe("Rule Engine", () => {
  it("learns from repeated successful feedback", () => {
    const re = new RuleEngine();
    for (let i = 0; i < 5; i++) {
      re.collectFeedback({ task: "deploy to production", result: "ok",
                           success: true, tool: "claude-code" });
    }
    const rules = re.getLearnedRules();
    expect(rules.length).toBeGreaterThanOrEqual(1);
    expect(rules[0].hits).toBeGreaterThanOrEqual(5);
  });

  it("tracks learning state", () => {
    const re = new RuleEngine();
    re.collectFeedback({ task: "a", result: "ok", success: true });
    re.collectFeedback({ task: "b", result: "ok", success: false });
    re.collectFeedback({ task: "c", result: "ok", success: true });
    const state = re.state;
    expect(state.totalFeedback).toBe(3);
    expect(state.successRate).toBeCloseTo(2 / 3);
  });

  it("suggests strategy from learned rules", () => {
    const re = new RuleEngine();
    for (let i = 0; i < 8; i++) {
      re.collectFeedback({ task: "refactor auth module", result: "ok",
                           success: true, tool: "claude-code" });
    }
    const s = re.suggest("refactor auth module");
    expect(s.confidence).toBeGreaterThan(0.5);
  });

  it("returns default suggestion when no rule exists", () => {
    const re = new RuleEngine();
    const s = re.suggest("totally new task");
    expect(s.recommendedTool).toBe("auto-detect");
    expect(s.confidence).toBe(0.5);
  });
});
