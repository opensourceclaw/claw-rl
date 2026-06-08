import { describe, it, expect } from "vitest";
import { RuleEngine } from "../../../src/rules/rule_engine";
import { BinaryRLJudge } from "../../../src/feedback/binary_rl";
import { ExperienceReplay } from "../../../src/experience/replay";
import { MetricsCollector } from "../../../src/observability/metrics";

// ── RuleEngine ────────────────────────────────────────────────────────

describe("RuleEngine", () => {
  it("collects feedback and creates rules on success", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "build typescript project", success: true });
    engine.collectFeedback({ task: "build typescript project", success: true });
    const rules = engine.getLearnedRules(10);
    expect(rules.length).toBeGreaterThanOrEqual(1);
    const rule = rules.find(r => r.ruleId.startsWith("rule_"));
    expect(rule).toBeDefined();
    expect(rule!.confidence).toBeGreaterThan(0.3);
  });

  it("does not create rule on failure", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "fail task", success: false });
    const rules = engine.getLearnedRules(10);
    expect(rules.length).toBe(0);
  });

  it("state tracks feedback statistics", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "a", success: true });
    engine.collectFeedback({ task: "b", success: false });
    const state = engine.state;
    expect(state.totalFeedback).toBe(2);
    expect(state.successRate).toBe(0.5);
  });

  it("suggest returns auto-detect when no rule learned", () => {
    const engine = new RuleEngine();
    const suggestion = engine.suggest("unknown task");
    expect(suggestion.recommendedTool).toBe("auto-detect");
    expect(suggestion.confidence).toBe(0.5);
  });

  it("suggest returns learned rule when confidence is high", () => {
    const engine = new RuleEngine();
    const task = "deploy production service";
    // Multiple successes to build confidence
    for (let i = 0; i < 10; i++) {
      engine.collectFeedback({ task, success: true, tool: "k8s-deploy" });
    }
    const suggestion = engine.suggest(task);
    expect(suggestion.confidence).toBeGreaterThan(0.5);
  });

  it("getLearnedRules respects topK limit", () => {
    const engine = new RuleEngine();
    for (let i = 0; i < 5; i++) {
      engine.collectFeedback({ task: `task_${i}`, success: true });
    }
    const rules = engine.getLearnedRules(2);
    expect(rules.length).toBeLessThanOrEqual(2);
  });
});

// ── BinaryRLJudge ─────────────────────────────────────────────────────

describe("BinaryRLJudge", () => {
  it("returns positive reward for positive feedback", () => {
    const judge = new BinaryRLJudge();
    const result = judge.judge("great work, this is perfect!");
    expect(result.reward).toBe(1);
  });

  it("returns negative reward for negative feedback", () => {
    const judge = new BinaryRLJudge();
    const result = judge.judge("this is wrong and broken, bad result");
    expect(result.reward).toBe(-1);
  });

  it("returns neutral for mixed or unknown feedback", () => {
    const judge = new BinaryRLJudge();
    const result = judge.judge("the sky is blue today");
    expect(result.reward).toBe(0);
    expect(result.confidence).toBe(0.5);
  });

  it("handles case insensitively", () => {
    const judge = new BinaryRLJudge();
    const result = judge.judge("GOOD job!");
    expect(result.reward).toBe(1);
  });
});

// ── ExperienceReplay ──────────────────────────────────────────────────

describe("ExperienceReplay", () => {
  it("pushes and samples experiences", () => {
    const replay = new ExperienceReplay(100);
    replay.push([1, 0], 1, 0.5, [0, 1], false);
    replay.push([0, 1], 0, -0.2, [1, 1], true);
    expect(replay.size).toBe(2);
    const sample = replay.sample(2);
    expect(sample).toHaveLength(2);
  });

  it("sample respects batch size when buffer is smaller", () => {
    const replay = new ExperienceReplay(100);
    replay.push([1], 0, 1, [0], true);
    expect(replay.sample(10)).toHaveLength(1);
  });

  it("evicts oldest entries when capacity exceeded", () => {
    const replay = new ExperienceReplay(3);
    replay.push([1], 1, 1, [1], false);
    replay.push([2], 2, 2, [2], false);
    replay.push([3], 3, 3, [3], false);
    replay.push([4], 4, 4, [4], false);
    expect(replay.size).toBe(3);
  });
});

// ── MetricsCollector ──────────────────────────────────────────────────

describe("MetricsCollector", () => {
  it("records and retrieves metrics", () => {
    const collector = new MetricsCollector();
    collector.record("test_metric", 0.5, { source: "unit_test" });
    expect(collector.metricCount).toBe(1);
    const results = collector.query("test_metric");
    expect(results).toHaveLength(1);
    expect(results[0].value).toBe(0.5);
  });

  it("computes average", () => {
    const collector = new MetricsCollector();
    collector.record("cpu", 0.4);
    collector.record("cpu", 0.6);
    expect(collector.average("cpu")).toBeCloseTo(0.5, 1);
  });

  it("reset clears all metrics", () => {
    const collector = new MetricsCollector();
    collector.record("m", 1);
    collector.reset();
    expect(collector.metricCount).toBe(0);
  });
});
