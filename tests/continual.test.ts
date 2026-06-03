// claw-rl v5.5.0 — Continual Learning test suite
import { describe, it, expect } from "vitest";
import { ContinualLearner } from "../src/continual/learner";
import type { TaskSnapshot } from "../src/continual/learner";
import { ForgettingPreventer } from "../src/continual/forgetting";
import { KnowledgeAccumulator } from "../src/continual/knowledge";
import type { KnowledgeEntry } from "../src/continual/knowledge";
import { ContinualSystem } from "../src/continual";

// === ContinualLearner ===

describe("ContinualLearner", () => {
  it("beginTask creates a snapshot", () => {
    const learner = new ContinualLearner();
    learner.beginTask("task-1", "domain_expertise", "tech");
    expect(learner.getTaskCount()).toBe(1);
    const tasks = learner.getAllTasks();
    expect(tasks[0].taskId).toBe("task-1");
    expect(tasks[0].domain).toBe("tech");
    expect(tasks[0].taskType).toBe("domain_expertise");
    expect(tasks[0].endTime).toBeNull();
  });

  it("observe updates successRate", () => {
    const learner = new ContinualLearner();
    learner.beginTask("t1", "skill_acquisition", "health");
    learner.observe("t1", true);
    learner.observe("t1", true);
    learner.observe("t1", false);
    const tasks = learner.getAllTasks();
    expect(tasks[0].samplesCount).toBe(3);
    expect(tasks[0].successRate).toBeCloseTo(2 / 3, 2);
  });

  it("observe with features triggers forgetting preventer", () => {
    const fp = new ForgettingPreventer();
    const learner = new ContinualLearner(fp);
    learner.beginTask("t1", "domain_expertise", "tech");
    learner.observe("t1", true, [0.5, 0.3, 0.8]);
    learner.observe("t1", false, [0.2, 0.1, 0.9]);
    learner.endTask("t1");
    const tasks = learner.getAllTasks();
    expect(tasks[0].ewcImportance.length).toBe(3);
  });

  it("endTask finalizes snapshot", () => {
    const learner = new ContinualLearner();
    learner.beginTask("t1", "pattern_discovery", "wealth");
    learner.observe("t1", true);
    const snap = learner.endTask("t1");
    expect(snap.endTime).not.toBeNull();
    expect(snap.samplesCount).toBe(1);
    expect(snap.successRate).toBe(1);
  });

  it("endTask throws for unknown task", () => {
    const learner = new ContinualLearner();
    expect(() => learner.endTask("nonexistent")).toThrow("not found");
  });

  it("multiple tasks are independent", () => {
    const learner = new ContinualLearner();
    learner.beginTask("t1", "domain_expertise", "tech");
    learner.observe("t1", true);
    learner.observe("t1", true);
    learner.endTask("t1");

    learner.beginTask("t2", "skill_acquisition", "health");
    learner.observe("t2", false);
    learner.endTask("t2");

    expect(learner.getTaskCount()).toBe(2);
    const t1 = learner.getAllTasks().find((t) => t.taskId === "t1")!;
    const t2 = learner.getAllTasks().find((t) => t.taskId === "t2")!;
    expect(t1.samplesCount).toBe(2);
    expect(t1.successRate).toBe(1);
    expect(t2.samplesCount).toBe(1);
    expect(t2.successRate).toBe(0);
  });

  it("getTasksByDomain filters correctly", () => {
    const learner = new ContinualLearner();
    learner.beginTask("t1", "domain_expertise", "tech");
    learner.beginTask("t2", "skill_acquisition", "health");
    learner.beginTask("t3", "pattern_discovery", "tech");
    learner.endTask("t1");
    learner.endTask("t2");
    learner.endTask("t3");

    const techTasks = learner.getTasksByDomain("tech");
    expect(techTasks.length).toBe(2);
    const healthTasks = learner.getTasksByDomain("health");
    expect(healthTasks.length).toBe(1);
    const empty = learner.getTasksByDomain("wealth");
    expect(empty.length).toBe(0);
  });

  it("observe works with stored task even when not active", () => {
    const learner = new ContinualLearner();
    learner.beginTask("t1", "domain_expertise", "tech");
    learner.endTask("t1");
    // observe on ended task should still update
    learner.observe("t1", true);
    const tasks = learner.getAllTasks();
    expect(tasks[0].samplesCount).toBe(1);
  });
});

// === ForgettingPreventer ===

describe("ForgettingPreventer", () => {
  it("updateImportance updates Fisher matrix", () => {
    const fp = new ForgettingPreventer();
    fp.updateImportance("t1", [1, 2, 3], true);
    const fisher = fp.computeFisher("t1");
    expect(fisher.length).toBe(3);
    expect(fisher.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2);
  });

  it("computeFisher normalizes correctly", () => {
    const fp = new ForgettingPreventer();
    fp.updateImportance("t1", [2, 1, 3], true);
    const fisher = fp.computeFisher("t1");
    // squared: [4, 1, 9], normalized: [4/14, 1/14, 9/14]
    expect(fisher[0]).toBeCloseTo(4 / 14, 2);
    expect(fisher[1]).toBeCloseTo(1 / 14, 2);
    expect(fisher[2]).toBeCloseTo(9 / 14, 2);
  });

  it("getEwcPenalty is higher for conflicting features", () => {
    const fp = new ForgettingPreventer(1.0); // high lambda
    // Train on old task with high values in dim 0
    fp.updateImportance("old", [5, 0, 0], true);
    fp.computeFisher("old");

    // New features that conflict (high in same dim) → higher penalty
    const penaltyConflict = fp.getEwcPenalty([5, 0, 0]);
    // New features that are orthogonal → lower penalty
    const penaltyOrthogonal = fp.getEwcPenalty([0, 5, 0]);

    expect(penaltyConflict).toBeGreaterThan(penaltyOrthogonal);
    expect(penaltyConflict).toBeGreaterThan(0);
  });

  it("empty preventer returns zero penalty", () => {
    const fp = new ForgettingPreventer();
    expect(fp.getEwcPenalty([1, 2, 3])).toBe(0);
  });

  it("sampleReplay returns correct count", () => {
    const fp = new ForgettingPreventer();
    for (let i = 0; i < 10; i++) {
      fp.updateImportance("t1", [i, i + 1], i % 2 === 0);
    }
    const samples = fp.sampleReplay(5);
    expect(samples.length).toBe(5);
    samples.forEach((s) => {
      expect(s.taskId).toBe("t1");
      expect(s.features.length).toBe(2);
    });
  });

  it("replay buffer capped at maxSize", () => {
    const fp = new ForgettingPreventer(0.5, 3);
    for (let i = 0; i < 10; i++) {
      fp.updateImportance("t1", [i], true);
    }
    const stats = fp.getStats();
    expect(stats.replayBufferSize).toBeLessThanOrEqual(3);
  });

  it("getStats returns correct counts", () => {
    const fp = new ForgettingPreventer(0.7);
    fp.updateImportance("t1", [1], true);
    fp.updateImportance("t2", [2], false);
    const stats = fp.getStats();
    expect(stats.tasksProtected).toBe(2);
    expect(stats.ewcLambda).toBe(0.7);
  });

  it("dimension mismatch is handled gracefully", () => {
    const fp = new ForgettingPreventer();
    fp.updateImportance("t1", [1, 2], true);
    // Update with different dimension should be a no-op, not a crash
    fp.updateImportance("t1", [1, 2, 3], true);
    expect(fp.computeFisher("t1").length).toBe(2);
  });

  it("computeFisher on nonexistent task returns empty", () => {
    const fp = new ForgettingPreventer();
    expect(fp.computeFisher("unknown")).toEqual([]);
  });
});

// === KnowledgeAccumulator ===

describe("KnowledgeAccumulator", () => {
  function makeTask(id: string, domain: string, count: number, rate: number): TaskSnapshot {
    return {
      taskId: id, taskType: "domain_expertise", domain,
      startTime: 1, endTime: 2, samplesCount: count,
      successRate: rate, ewcImportance: [], checkpointPath: null,
    };
  }

  it("storeKnowledge creates an entry", () => {
    const acc = new KnowledgeAccumulator();
    acc.storeKnowledge("t1", makeTask("t1", "tech", 10, 0.8));
    expect(acc.getAll().length).toBe(1);
    expect(acc.getAll()[0].domain).toBe("tech");
    expect(acc.getAll()[0].successRate).toBe(0.8);
  });

  it("retrieve filters by domain and minSuccessRate", () => {
    const acc = new KnowledgeAccumulator();
    acc.storeKnowledge("t1", makeTask("t1", "tech", 10, 0.9));
    acc.storeKnowledge("t2", makeTask("t2", "tech", 5, 0.3));
    acc.storeKnowledge("t3", makeTask("t3", "health", 8, 0.7));

    const tech = acc.retrieve("tech");
    expect(tech.length).toBe(2);
    const techHigh = acc.retrieve("tech", 0.5);
    expect(techHigh.length).toBe(1);
    expect(techHigh[0].taskId).toBe("t1");
  });

  it("getTransferCandidates returns top performers", () => {
    const acc = new KnowledgeAccumulator();
    acc.storeKnowledge("t1", makeTask("t1", "wealth", 10, 0.85));
    acc.storeKnowledge("t2", makeTask("t2", "wealth", 5, 0.4));
    const candidates = acc.getTransferCandidates("wealth");
    expect(candidates.length).toBe(1);
    expect(candidates[0].taskId).toBe("t1");
  });

  it("findRelated tracks related tasks", () => {
    const acc = new KnowledgeAccumulator();
    acc.storeKnowledge("t1", makeTask("t1", "tech", 10, 0.8));
    acc.storeKnowledge("t2", makeTask("t2", "tech", 8, 0.7));

    const entries = acc.getAll();
    const t2 = entries.find((e) => e.taskId === "t2")!;
    expect(t2.relatedTasks).toContain("t1");
  });

  it("empty accumulator returns empty arrays", () => {
    const acc = new KnowledgeAccumulator();
    expect(acc.retrieve("tech")).toEqual([]);
    expect(acc.getTransferCandidates("tech")).toEqual([]);
    expect(acc.getAll()).toEqual([]);
  });
});

// === ContinualSystem ===

describe("ContinualSystem", () => {
  it("processExperience auto-creates and observes task", () => {
    const sys = new ContinualSystem();
    sys.processExperience("task-1", "domain_expertise", "tech", [0.5, 0.8], true);
    sys.processExperience("task-1", "domain_expertise", "tech", [0.6, 0.7], true);
    expect(sys.learner.getTaskCount()).toBe(1);

    const snap = sys.finalizeTask("task-1");
    expect(snap.samplesCount).toBe(2);
    expect(snap.successRate).toBe(1);
  });

  it("finalizeTask completes full pipeline", () => {
    const sys = new ContinualSystem();
    sys.processExperience("t1", "skill_acquisition", "health", [1, 2, 3], true);
    sys.processExperience("t1", "skill_acquisition", "health", [1, 2, 3], false);
    const snap = sys.finalizeTask("t1");

    expect(snap.endTime).not.toBeNull();
    expect(snap.samplesCount).toBe(2);
    expect(snap.successRate).toBe(0.5);

    // Knowledge should be stored
    const knowledge = sys.accumulator.retrieve("health");
    expect(knowledge.length).toBe(1);
    expect(knowledge[0].taskId).toBe("t1");
  });

  it("getRelevantKnowledge returns combined data", () => {
    const sys = new ContinualSystem();
    sys.processExperience("t1", "domain_expertise", "tech", [1, 2], true);
    sys.finalizeTask("t1");

    const result = sys.getRelevantKnowledge("tech");
    expect(result.knowledge.length).toBe(1);
    expect(result.totalTasks).toBe(1);
    expect(typeof result.ewcPenalty).toBe("number");
    expect(typeof result.replaySamples).toBe("number");
  });

  it("empty features are handled gracefully", () => {
    const sys = new ContinualSystem();
    // Should not throw
    sys.processExperience("t1", "domain_expertise", "tech", [], true);
    sys.processExperience("t1", "domain_expertise", "tech", [], false);
    const snap = sys.finalizeTask("t1");
    expect(snap.samplesCount).toBe(2);
    expect(snap.successRate).toBe(0.5);
  });
});
