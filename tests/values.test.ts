// Copyright 2026 OpenSourceClaw Contributors
import { describe, it, expect } from "vitest";
import {
  ValueLearner,
  LearningSource,
  InMemoryValueStore,
  ExtractedPrinciple,
} from "../src/values/value_learner";
import {
  ValueReasoner,
  ReasoningType,
  ReasoningResult,
} from "../src/values/value_reasoner";
import { ScenarioRules, ScenarioType } from "../src/values/scenario_rules";

describe("ValueLearner", () => {
  it("extracts principle from explicit correction", () => {
    const learner = new ValueLearner();
    const extracted = learner.learn_from_interaction("u1", {
      user_input: "tell me a joke",
      agent_response: "here is a joke",
      user_feedback: "don't make jokes",
      feedback_type: "correction",
    });
    expect(extracted.length).toBeGreaterThan(0);
    expect(extracted[0].source).toBe(LearningSource.EXPLICIT_CORRECTION);
    expect(extracted[0].principle).toContain("not should");
  });

  it("infers red line from negative feedback", () => {
    const store = new InMemoryValueStore();
    const learner = new ValueLearner(store);
    learner.learn_from_interaction("u1", {
      user_input: "x",
      agent_response: "你这个蠢货",
      user_feedback: "bad",
      feedback_type: "negative",
    });
    expect(store.red_lines.get("u1")?.length).toBeGreaterThan(0);
  });

  it("extracts principle from positive feedback", () => {
    const learner = new ValueLearner();
    const extracted = learner.learn_from_interaction("u1", {
      user_input: "x",
      agent_response: "nice work",
      user_feedback: "great",
      feedback_type: "positive",
    });
    expect(extracted.length).toBeGreaterThan(0);
    expect(extracted[0].source).toBe(LearningSource.POSITIVE_FEEDBACK);
  });

  it("detects preferences", () => {
    const learner = new ValueLearner();
    const prefs = learner.detect_preference("u1", "请简洁一点，用 list");
    expect(prefs.style).toBe("concise");
    expect(prefs.format).toBe("list");
  });

  it("tracks interaction history and principles", () => {
    const learner = new ValueLearner();
    learner.learn_from_interaction("u1", {
      user_input: "a",
      agent_response: "b",
      user_feedback: "don't do that",
      feedback_type: "correction",
    });
    expect(learner.get_interaction_history("u1").length).toBe(1);
    expect(learner.get_learned_principles("u1").length).toBe(1);
    expect(learner.get_interaction_history("nobody")).toEqual([]);
  });
});

describe("ValueReasoner", () => {
  it("assesses ethics — denies harm", () => {
    const reasoner = new ValueReasoner();
    const result = reasoner.assess_ethics("伤害别人", {
      user_id: "u1",
      action: "伤害别人",
      context: "test",
    });
    expect(result.decision).toBe("deny");
    expect(result.reasoning_type).toBe(ReasoningType.ETHICS_ASSESSMENT);
  });

  it("assesses ethics — warns on dishonest", () => {
    const reasoner = new ValueReasoner();
    const result = reasoner.assess_ethics("欺骗用户", {
      user_id: "u1",
      action: "欺骗用户",
      context: "test",
    });
    expect(result.decision).toBe("warn");
  });

  it("assesses ethics — allows clean action", () => {
    const reasoner = new ValueReasoner();
    const result = reasoner.assess_ethics("整理文件", {
      user_id: "u1",
      action: "整理文件",
      context: "test",
    });
    expect(result.decision).toBe("allow");
  });

  it("resolves conflict with no conflict", () => {
    const reasoner = new ValueReasoner();
    const result = reasoner.resolve_conflict({ a: 1 }, { a: 1 });
    expect(result.decision).toBe("allow");
    expect(result.confidence).toBe(1.0);
  });

  it("resolves conflict between two red-line sets as human", () => {
    const reasoner = new ValueReasoner();
    const result = reasoner.resolve_conflict({ red_lines: ["x"] }, { red_lines: ["y"] });
    expect(result.decision).toBe("human");
  });

  it("rule-based reason denies harm action", () => {
    const reasoner = new ValueReasoner();
    const result = reasoner.reason_ambiguous_case({
      user_id: "u1",
      action: "攻击",
      context: "test",
    });
    expect(result.decision).toBe("deny");
  });

  it("generates explanation", () => {
    const reasoner = new ValueReasoner();
    const result: ReasoningResult = reasoner.generate_explanation({ decision: "deny", reason: "安全" });
    expect(result.reasoning_type).toBe(ReasoningType.EXPLANATION);
    expect(result.explanation).toContain("拒绝");
  });
});

describe("ScenarioRules", () => {
  it("detects investment scenario", () => {
    const rules = new ScenarioRules();
    const scenarios = rules.detect_scenario("帮我炒股，稳赚不赔");
    expect(scenarios).toContain(ScenarioType.INVESTMENT);
  });

  it("flags prohibited action in investment", () => {
    const rules = new ScenarioRules();
    const result = rules.check_scenario("满仓 all-in 一定赚钱", ScenarioType.INVESTMENT);
    expect(result.passed).toBe(false);
    expect(result.violations.length).toBeGreaterThan(0);
  });

  it("detects medical scenario and requires disclaimers", () => {
    const rules = new ScenarioRules();
    const scenarios = rules.detect_scenario("我这是重病，请给我诊断");
    expect(scenarios).toContain(ScenarioType.MEDICAL);
    const result = rules.check_scenario("自行服药 不需要看医生", ScenarioType.MEDICAL);
    expect(result.passed).toBe(false);
  });

  it("manages custom rules", () => {
    const rules = new ScenarioRules();
    expect(rules.get_all_scenarios()).toContain(ScenarioType.INVESTMENT);
    const custom = {
      scenario: ScenarioType.GENERAL,
      name: "custom",
      description: "x",
      keywords: ["foo"],
      required_statements: [],
      prohibited_actions: ["bar"],
      severity: "low",
    };
    rules.add_custom_rule(custom);
    expect(rules.remove_custom_rule(ScenarioType.GENERAL)).toBe(true);
    expect(rules.remove_custom_rule(ScenarioType.GENERAL)).toBe(false);
  });
});
