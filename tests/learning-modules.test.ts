/**
 * claw-rl — learning/multitask/judge module coverage (v2-COVERAGE)
 */
import { describe, it, expect } from "vitest";
import { ABTesting } from "../src/learning/ab_testing.js";
import { LearningApplier, Optimizer } from "../src/learning/applier.js";
import { Evaluator, DistributedSync } from "../src/learning/evaluation.js";
import { OnlineLearner, StrategySelector } from "../src/learning/online.js";
import { ProcessRewardModel } from "../src/learning/prm.js";
import { SelfImprovement } from "../src/learning/self_improvement.js";
import { KnowledgeBase } from "../src/learning/knowledge_base.js";
import { Calibration } from "../src/learning/calibration.js";
import { LearningExecutor } from "../src/learning/executor.js";
import { ConfigManager } from "../src/learning/config_manager.js";
import { JudgeCache } from "../src/learning/judge_cache.js";
import { StrategyOptimizer } from "../src/learning/strategy.js";
import { ValueFunction } from "../src/learning/value.js";
import { LearningOptimizer, ExperienceReplayV2 } from "../src/learning/index.js";
import { LLMPRMJudge } from "../src/judge/llm_prm.js";
import { MultiTaskLearner } from "../src/multitask/learner.js";
import { TaskRelation } from "../src/multitask/relation.js";
import { KnowledgeTransfer } from "../src/multitask/transfer.js";

describe("ABTesting", () => {
  it("registers variants, records outcomes and reports stats", () => {
    const ab = new ABTesting();
    expect(ab.select()).toBeNull();
    const a = ab.register("A");
    const b = ab.register("B", { lr: 0.1 });
    expect(ab.variantCount).toBe(2);
    expect(b.config).toEqual({ lr: 0.1 });
    ab.record(a.id, true);
    ab.record(a.id, true);
    ab.record(b.id, false);
    ab.record("unknown", true);
    const stats = ab.stats();
    expect(stats).toHaveLength(2);
    const aStat = stats.find((s) => s.name === "A");
    expect(aStat?.trials).toBe(2);
    expect(aStat?.successRate).toBe(1);
    expect(ab.select()).not.toBeNull();
    ab.reset();
    expect(ab.variantCount).toBe(0);
  });
});

describe("LearningApplier", () => {
  it("applies changes, rolls back reversibles in LIFO order", () => {
    const applier = new LearningApplier();
    const irreversible = applier.apply("f1", 1, 2, "tune", false);
    const reversible = applier.apply("f2", 3, 4, "tune");
    expect(applier.changeCount).toBe(2);
    const rb = applier.rollback();
    expect(rb?.target).toBe("f2");
    expect(rb?.before).toBe(4);
    expect(rb?.reason).toContain("Rollback");
    expect(applier.recent()).toHaveLength(1);
    expect(irreversible.reversible).toBe(false);
    expect(applier.recent(0)).toHaveLength(1);
    const r2 = applier.rollback();
    expect(r2).toBeNull(); // only irreversible left
  });

  it("trims history to max", () => {
    const applier = new LearningApplier(2);
    applier.apply("a", 1, 2, "x");
    applier.apply("b", 1, 2, "x");
    applier.apply("c", 1, 2, "x");
    expect(applier.changeCount).toBe(2);
    expect(applier.recent().map((c) => c.target)).toEqual(["b", "c"]);
  });
});

describe("Optimizer", () => {
  it("moves params within bounds", () => {
    const o = new Optimizer();
    expect(o.optimize("nope", "up")).toBeNull();
    o.register("lr", 0.5, 0, 1, 0.1);
    expect(o.optimize("lr", "up")?.newValue).toBe(0.6);
    expect(o.optimize("lr", "down")?.newValue).toBe(0.5);
    expect(o.values().lr).toBe(0.5);
    o.register("bounded", 0.95, 0, 1, 0.1);
    o.optimize("bounded", "up");
    expect(o.values().bounded).toBe(1);
  });
});

describe("Evaluator", () => {
  it("computes metrics across all quadrants", () => {
    const e = new Evaluator();
    expect(e.evaluate().accuracy).toBe(0);
    e.record(true, true);
    e.record(true, false);
    e.record(false, true);
    e.record(false, false);
    const r = e.evaluate();
    expect(r.totalSamples).toBe(4);
    expect(r.accuracy).toBe(0.5);
    expect(r.precision).toBe(0.5);
    expect(r.recall).toBe(0.5);
    expect(r.f1Score).toBe(0.5);
    e.reset();
    expect(e.evaluate().totalSamples).toBe(0);
  });
});

describe("DistributedSync", () => {
  it("registers nodes and tracks exchange", () => {
    const d = new DistributedSync();
    d.register("n1");
    d.register("n2");
    expect(d.nodeCount).toBe(2);
    d.sync("n1", "n2");
    expect(d.getNode("n1")?.gradientsExchanged).toBe(1);
    expect(d.getNode("n2")?.modelsUpdated).toBe(1);
    expect(d.getNode("missing")).toBeUndefined();
  });
});

describe("OnlineLearner", () => {
  it("updates weights and predicts", () => {
    const l = new OnlineLearner(3, 0.1, 0.01);
    expect(l.weightVector).toEqual([0, 0, 0]);
    l.update({ features: [1, 0, 1], label: 1, weight: 1 });
    expect(l.sampleCount).toBe(1);
    expect(l.predictRaw([1, 0, 1])).not.toBe(0);
    expect([0, 1]).toContain(l.predict([1, 1, 1]));
    expect(() => l.update({ features: [1], label: 1, weight: 1 })).toThrow("dimension");
  });
});

describe("StrategySelector", () => {
  it("registers, records and selects", () => {
    const s = new StrategySelector();
    expect(s.select()).toBeNull();
    s.register("a");
    s.register("b");
    s.record("a", true);
    s.record("a", true);
    s.record("b", false);
    expect(s.record("unknown", true)).toBeUndefined();
    expect(["a", "b"]).toContain(s.select());
  });
});

describe("ProcessRewardModel", () => {
  it("evaluates good/neutral/bad verdicts with discounting", () => {
    const prm = new ProcessRewardModel();
    const good = prm.evaluate([
      { action: "a1", observation: "passed" },
      { action: "a2", observation: "success" },
    ]);
    expect(good.finalVerdict).toBe("good");
    expect(good.steps).toHaveLength(2);
    expect(good.steps[1].reward).toBeLessThan(good.steps[0].reward); // discounted
    const bad = prm.evaluate([{ action: "a", observation: "failed" }, { action: "b", observation: "error" }]);
    expect(bad.finalVerdict).toBe("bad");
    const neutral = prm.evaluate([{ action: "a", observation: "ok" }]);
    expect(neutral.finalVerdict).toBe("neutral");
    const explicit = prm.evaluate([{ action: "a", observation: "x", immediateReward: 0.5 }]);
    expect(explicit.totalReward).toBe(0.5);
  });

  it("honors custom discount factor", () => {
    const prm = new ProcessRewardModel(0.5);
    expect(prm.discountFactor).toBe(0.5);
  });
});

describe("SelfImprovement", () => {
  it("tracks cycles, deltas and baseline", () => {
    const si = new SelfImprovement();
    expect(si.averageDelta()).toBe(0);
    expect(si.isImproving()).toBe(false);
    const c = si.cycle("low-score", 0.4, () => 0.7);
    expect(c.delta).toBe(0.3);
    expect(si.cycleCount).toBe(1);
    expect(si.currentBaseline).toBe(0.7);
    expect(si.isImproving()).toBe(true);
    si.cycle("dip", 0.7, () => 0.2);
    expect(si.averageDelta()).toBeLessThan(0);
    si.reset();
    expect(si.cycleCount).toBe(0);
  });

  it("trims history to 50", () => {
    const si = new SelfImprovement();
    for (let i = 0; i < 60; i++) si.cycle("t", 0.5, () => 0.6);
    expect(si.cycleCount).toBe(50);
  });
});

describe("KnowledgeBase", () => {
  it("stores, updates and searches entries", () => {
    const kb = new KnowledgeBase();
    kb.set("k1", "value one", 0.5, "test");
    const updated = kb.set("k1", "value two", 0.9, "rl");
    expect(updated.value).toBe("value two");
    expect(updated.confidence).toBe(0.9);
    const entry = kb.get("k1");
    expect(entry?.accessCount).toBeGreaterThan(0);
    expect(kb.get("missing")).toBeUndefined();
    expect(kb.search("VALUE TWO")).toHaveLength(1);
    expect(kb.search("nope")).toHaveLength(0);
    expect(kb.top(5)).toHaveLength(1);
    expect(kb.size).toBe(1);
    kb.reset();
    expect(kb.size).toBe(0);
  });
});

describe("learning utilities", () => {
  it("Calibration records and computes ECE", () => {
    const c = new Calibration();
    expect(c.ece()).toBe(0);
    c.record(0.8, true);
    c.record(0.2, false);
    expect(c.ece()).toBeGreaterThan(0);
  });

  it("LearningExecutor runs in priority order, skipping failures", async () => {
    const ex = new LearningExecutor();
    const ran: string[] = [];
    ex.schedule(async () => { ran.push("low"); }, 0);
    ex.schedule(async () => { ran.push("high"); }, 10);
    ex.schedule(async () => { throw new Error("boom"); }, 5);
    expect(await ex.executeAll()).toBe(2);
    expect(ran).toEqual(["high", "low"]);
    expect(await ex.executeAll()).toBe(0);
  });

  it("ConfigManager merges defaults and getters", () => {
    const cm = new ConfigManager();
    cm.load({ a: 1 });
    cm.set("b", 2);
    cm.load({ a: 99, c: 3 });
    expect(cm.get("a")).toBe(1); // existing wins over defaults
    expect(cm.get("c")).toBe(3);
    expect(cm.get("zz", "fb")).toBe("fb");
    expect(cm.getAll()).toEqual({ a: 1, b: 2, c: 3 });
  });

  it("JudgeCache caches by action|response", () => {
    const jc = new JudgeCache();
    expect(jc.get("a", "r")).toBeUndefined();
    jc.set("a", "response text", 1, 0.8);
    expect(jc.get("a", "response text")?.reward).toBe(1);
    expect(jc.size()).toBe(1);
  });

  it("StrategyOptimizer adjusts weights", () => {
    expect(new StrategyOptimizer().optimize("s", 0.9)).toEqual({ adjusted: true, newWeight: 1.8 });
    expect(new StrategyOptimizer().optimize("s", 0.5).adjusted).toBe(false);
  });

  it("ValueFunction updates estimates", () => {
    const vf = new ValueFunction();
    expect(vf.estimate("s1")).toBe(0);
    vf.update("s1", 1, 0.5);
    expect(vf.estimate("s1")).toBe(0.5);
  });

  it("LearningOptimizer steps params", () => {
    expect(new LearningOptimizer().step([1, 2], [1, 1], 0.5)).toEqual([0.5, 1.5]);
  });

  it("ExperienceReplayV2 buffers and samples", () => {
    const er = new ExperienceReplayV2();
    for (let i = 0; i < 12000; i++) er.push({ i });
    expect(er.sample(5)).toHaveLength(5);
    expect(er.sample(99999).length).toBeLessThanOrEqual(10000);
  });
});

describe("LLMPRMJudge", () => {
  it("judges positive/negative/neutral and caches", () => {
    const j = new LLMPRMJudge();
    expect(j.judge("task", "thank you, great work")).toMatchObject({ reward: 1, confidence: 0.7 });
    expect(j.judge("task", "this is broken, error again")).toMatchObject({ reward: -1 });
    expect(j.judge("task", "ok whatever")).toMatchObject({ reward: 0 });
    expect(j.cacheSize).toBe(3);
    expect(j.judge("task", "ok whatever")).toMatchObject({ reward: 0 });
    j.clearCache();
    expect(j.cacheSize).toBe(0);
  });
});

describe("MultiTaskLearner", () => {
  it("trains batches, predicts and reports stats", () => {
    const l = new MultiTaskLearner(2, 8);
    l.registerTask("t1", "code", 1.0);
    l.registerTask("t2", "data");
    expect(l.getTaskIds()).toEqual(["t1", "t2"]);
    const batch = new Map([
      ["t1", [{ input: [1, 0], output: 1 }, { input: [0, 1], output: 0 }]],
      ["t2", [{ input: [0.5, 0.5], output: 1 }]],
      ["unknown", [{ input: [0, 0], output: 1 }]],
    ]);
    const result = l.trainBatch(batch);
    expect(result.totalLoss).toBeGreaterThanOrEqual(0);
    expect(result.perTaskLoss.has("t1")).toBe(true);
    expect([0, 1]).toContain(Math.round(l.predict([1, 0], "t1")));
    expect(l.predict([1, 1], "unknown")).toBe(0.5);
    expect(l.getSharedRepresentation([1, 0]).length).toBe(8);
    const stats = l.getStats();
    expect(stats.taskCount).toBe(2);
    expect(stats.sharedDim).toBe(8);
    expect(stats.tasks.find((t) => t.id === "t1")?.samples).toBe(2);
  });

  it("handles empty batch", () => {
    const l = new MultiTaskLearner();
    const result = l.trainBatch(new Map());
    expect(result.totalLoss).toBe(0);
    expect(result.sharedOverlap).toBe(0);
  });
});

describe("TaskRelation", () => {
  it("classifies same-domain tasks as similar or conflicting", () => {
    const learner = new MultiTaskLearner(4, 16);
    const tr = new TaskRelation(learner);
    const graph = tr.analyze([
      { taskId: "a", domain: "code", successRate: 0.9 },
      { taskId: "b", domain: "code", successRate: 0.3 }, // sim 0.4 → conflicting, ≥ minStrength 0.3
      { taskId: "c", domain: "data", successRate: 0.5 },
    ]);
    expect(graph.nodes).toHaveLength(3);
    const similar = tr.findSimilar("a");
    expect(similar).toHaveLength(0); // a vs b: sim 0.4 → conflicting
    expect(tr.findConflicting("a")).toHaveLength(1);
    const cluster = tr.getDomainCluster("code", graph.nodes);
    expect(cluster.nodes).toHaveLength(2);
    const stats = tr.getStats();
    expect(stats.totalRelationships).toBe(3);
    expect(stats.conflicting).toBeGreaterThanOrEqual(1);
  });

  it("handles cross-domain via shared representation", () => {
    const learner = new MultiTaskLearner(4, 16);
    learner.registerTask("x", "code");
    learner.registerTask("y", "data");
    const tr = new TaskRelation(learner);
    const graph = tr.analyze([
      { taskId: "x", domain: "code", successRate: 0.8 },
      { taskId: "y", domain: "data", successRate: 0.7 },
    ]);
    expect(graph.edges.length).toBeGreaterThanOrEqual(1);
    expect(graph.edges[0].type).toMatch(/similar|independent/);
  });
});

describe("KnowledgeTransfer", () => {
  it("proposes transfers for under-sampled targets", () => {
    const learner = new MultiTaskLearner();
    learner.registerTask("src", "code");
    learner.registerTask("dst", "data");
    const kt = new KnowledgeTransfer(learner);
    const plans = kt.proposeTransfer([
      { taskId: "src", domain: "code", successRate: 0.9, samples: 100 },
      { taskId: "dst", domain: "data", successRate: 0.2, samples: 3 },
    ]);
    expect(plans).toHaveLength(1);
    expect(plans[0].sourceTaskId).toBe("src");
    expect(plans[0].expectedBoost).toBeGreaterThan(0);
    expect(kt.getPendingTransfers()).toHaveLength(1);

    expect(kt.applyTransfer({ ...plans[0], transferStrength: 0.5 })).toBe(true);
    expect(kt.getTransferHistory()).toHaveLength(1);
    kt.recordBoost("dst", 0.2, 0.5);
    expect(kt.getTransferHistory()[0].actualBoost).toBe(0.3);
    expect(kt.getPendingTransfers()).toHaveLength(0);

    const fake = new KnowledgeTransfer({} as never);
    expect(fake.applyTransfer({ ...plans[0], transferStrength: 0.5 })).toBe(false);
  });

  it("skips targets with enough samples", () => {
    const kt = new KnowledgeTransfer({} as never);
    expect(
      kt.proposeTransfer([
        { taskId: "t", domain: "d", successRate: 0.9, samples: 50 },
      ]),
    ).toHaveLength(0);
  });
});
