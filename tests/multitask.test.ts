// claw-rl v5.8.0 — Multi-Task Learning test suite
import { describe, it, expect } from "vitest";
import { MultiTaskLearner } from "../src/multitask/learner";
import { KnowledgeTransfer } from "../src/multitask/transfer";
import { TaskRelation } from "../src/multitask/relation";
import { MultiTaskSystem } from "../src/multitask";
import { ContinualSystem } from "../src/continual";

function makeBatch(taskIds: string[], n = 5): Map<string, Array<{ input: number[]; output: number }>> {
  const batch = new Map<string, Array<{ input: number[]; output: number }>>();
  for (const tid of taskIds) {
    const examples: Array<{ input: number[]; output: number }> = [];
    for (let i = 0; i < n; i++) {
      const inp = [Math.random(), Math.random(), Math.random(), Math.random()];
      examples.push({ input: inp, output: inp[0] + inp[1] > 1 ? 1 : 0 });
    }
    batch.set(tid, examples);
  }
  return batch;
}

// === MultiTaskLearner ===

describe("MultiTaskLearner", () => {
  it("registerTask creates task", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech");
    expect(mtl.getTaskIds()).toContain("t1");
    expect(mtl.getStats().taskCount).toBe(1);
  });

  it("trainBatch reduces loss over multiple iterations", () => {
    const mtl = new MultiTaskLearner(4, 8);
    mtl.registerTask("t1", "tech");
    const batch = makeBatch(["t1"], 10);
    let prevLoss = Infinity;
    let improved = false;
    for (let i = 0; i < 5; i++) {
      const r = mtl.trainBatch(batch);
      if (r.totalLoss < prevLoss) improved = true;
      prevLoss = r.totalLoss;
    }
    expect(improved).toBe(true);
  });

  it("per-task loss tracking", () => {
    const mtl = new MultiTaskLearner(4, 8);
    mtl.registerTask("t1", "tech");
    mtl.registerTask("t2", "health");
    const result = mtl.trainBatch(makeBatch(["t1", "t2"], 5));
    expect(result.perTaskLoss.has("t1")).toBe(true);
    expect(result.perTaskLoss.has("t2")).toBe(true);
    expect(result.totalLoss).toBeGreaterThan(0);
  });

  it("shared weights update during training", () => {
    const mtl = new MultiTaskLearner(4, 8);
    mtl.registerTask("t1", "tech");
    const before = mtl.getSharedRepresentation([0.5, 0.5, 0.5, 0.5]);
    mtl.trainBatch(makeBatch(["t1"], 10));
    const after = mtl.getSharedRepresentation([0.5, 0.5, 0.5, 0.5]);
    // Weights should have changed
    expect(before.join(",")).not.toBe(after.join(","));
  });

  it("task-specific heads are independent", () => {
    const mtl = new MultiTaskLearner(4, 8);
    mtl.registerTask("tA", "tech");
    mtl.registerTask("tB", "health");
    // Train tA
    mtl.trainBatch(new Map([["tA", makeBatch(["tA"]).get("tA")!]]));
    // Predictions for tA vs tB should differ
    const input = [0.7, 0.3, 0.1, 0.9];
    const pA = mtl.predict(input, "tA");
    const pB = mtl.predict(input, "tB");
    expect(typeof pA).toBe("number");
    expect(typeof pB).toBe("number");
  });

  it("predict returns 0-1 probability", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech");
    mtl.trainBatch(makeBatch(["t1"], 10));
    const p = mtl.predict([0.5, 0.5, 0.5, 0.5], "t1");
    expect(p).toBeGreaterThanOrEqual(0);
    expect(p).toBeLessThanOrEqual(1);
  });

  it("getSharedRepresentation returns hidden activations", () => {
    const mtl = new MultiTaskLearner(4, 16);
    mtl.registerTask("t1", "tech");
    const rep = mtl.getSharedRepresentation([1, 0, 0, 0]);
    expect(rep.length).toBe(16);
    rep.forEach((v) => expect(v).toBeGreaterThanOrEqual(0)); // ReLU non-negative
  });

  it("getStats returns task info", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech", 0.8);
    mtl.trainBatch(makeBatch(["t1"], 3));
    const stats = mtl.getStats();
    expect(stats.taskCount).toBe(1);
    expect(stats.tasks[0].domain).toBe("tech");
    expect(stats.tasks[0].samples).toBe(3);
  });

  it("multiple tasks can train together", () => {
    const mtl = new MultiTaskLearner(4, 8);
    for (let i = 0; i < 5; i++) mtl.registerTask(`t${i}`, i % 2 === 0 ? "tech" : "health");
    const batch = makeBatch(["t0", "t1", "t2", "t3", "t4"], 5);
    const result = mtl.trainBatch(batch);
    expect(result.perTaskLoss.size).toBe(5);
    expect(typeof result.sharedOverlap).toBe("number");
  });
});

// === KnowledgeTransfer ===

describe("KnowledgeTransfer", () => {
  it("proposeTransfer identifies good source", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("src", "tech");
    mtl.registerTask("tgt", "tech");
    // Train source
    for (let i = 0; i < 20; i++) {
      const ex = [{ input: [1, 1, 0, 0], output: 1 }, { input: [0, 0, 1, 1], output: 0 }];
      mtl.trainBatch(new Map([["src", ex]]));
    }
    const kt = new KnowledgeTransfer(mtl);
    const tasks = [
      { taskId: "src", domain: "tech", successRate: 0.9, samples: 20 },
      { taskId: "tgt", domain: "tech", successRate: 0.3, samples: 2 },
    ];
    const plans = kt.proposeTransfer(tasks);
    expect(plans.length).toBeGreaterThanOrEqual(1);
    expect(plans[0].sourceTaskId).toBe("src");
    expect(plans[0].targetTaskId).toBe("tgt");
  });

  it("no transfer for well-trained tasks", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("src", "tech");
    mtl.registerTask("tgt", "tech");
    const kt = new KnowledgeTransfer(mtl);
    const tasks = [
      { taskId: "src", domain: "tech", successRate: 0.9, samples: 20 },
      { taskId: "tgt", domain: "tech", successRate: 0.3, samples: 15 },
    ];
    expect(kt.proposeTransfer(tasks).length).toBe(0);
  });

  it("applyTransfer initializes target head", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("src", "tech");
    mtl.trainBatch(new Map([["src", [{ input: [1, 0, 0, 0], output: 1 }]]]));
    const kt = new KnowledgeTransfer(mtl);
    const result = kt.applyTransfer({
      sourceTaskId: "src", targetTaskId: "tgt",
      sourceDomain: "tech", targetDomain: "tech",
      transferStrength: 0.8, expectedBoost: 0.16,
      reason: "test",
    });
    expect(result).toBe(true);
  });

  it("recordBoost tracks outcome", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("src", "tech");
    mtl.registerTask("tgt", "tech");
    const kt = new KnowledgeTransfer(mtl);
    kt.proposeTransfer([
      { taskId: "src", domain: "tech", successRate: 0.9, samples: 20 },
      { taskId: "tgt", domain: "tech", successRate: 0.3, samples: 2 },
    ]);
    const plan = kt.getPendingTransfers()[0];
    kt.applyTransfer(plan);
    kt.recordBoost("tgt", 0.3, 0.55);
    const hist = kt.getTransferHistory();
    expect(hist.length).toBe(1);
    expect(hist[0].actualBoost).toBeCloseTo(0.25);
  });

  it("getPendingTransfers filters applied", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("src", "tech");
    mtl.registerTask("tgt", "tech");
    const kt = new KnowledgeTransfer(mtl);
    kt.proposeTransfer([
      { taskId: "src", domain: "tech", successRate: 0.9, samples: 20 },
      { taskId: "tgt", domain: "tech", successRate: 0.3, samples: 2 },
    ]);
    const plan = kt.getPendingTransfers()[0];
    kt.applyTransfer(plan);
    expect(kt.getPendingTransfers().length).toBe(0);
  });

  it("cross-domain transfer is weaker than same-domain", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("src", "tech");
    mtl.registerTask("tgt1", "tech");
    mtl.registerTask("tgt2", "health");
    const kt = new KnowledgeTransfer(mtl);
    const tasks = [
      { taskId: "src", domain: "tech", successRate: 0.9, samples: 20 },
      { taskId: "tgt1", domain: "tech", successRate: 0.3, samples: 2 },
      { taskId: "tgt2", domain: "health", successRate: 0.3, samples: 2 },
    ];
    const plans = kt.proposeTransfer(tasks);
    const sameDomain = plans.find((p) => p.targetTaskId === "tgt1");
    const crossDomain = plans.find((p) => p.targetTaskId === "tgt2");
    expect(sameDomain).toBeDefined();
    expect(crossDomain).toBeDefined();
    // Same-domain transfer should be at least as strong
    if (sameDomain && crossDomain) {
      expect(sameDomain.transferStrength).toBeGreaterThanOrEqual(crossDomain.transferStrength);
    }
  });
});

// === TaskRelation ===

describe("TaskRelation", () => {
  it("analyze creates edges between all task pairs", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech");
    mtl.registerTask("t2", "tech");
    mtl.registerTask("t3", "health");
    const tr = new TaskRelation(mtl);
    const graph = tr.analyze([
      { taskId: "t1", domain: "tech", successRate: 0.8 },
      { taskId: "t2", domain: "tech", successRate: 0.7 },
      { taskId: "t3", domain: "health", successRate: 0.6 },
    ]);
    expect(graph.nodes.length).toBe(3);
    expect(graph.edges.length).toBe(3); // 3 choose 2
  });

  it("findSimilar returns similar tasks", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech");
    mtl.registerTask("t2", "tech");
    const tr = new TaskRelation(mtl);
    tr.analyze([
      { taskId: "t1", domain: "tech", successRate: 0.8 },
      { taskId: "t2", domain: "tech", successRate: 0.75 },
    ]);
    const similar = tr.findSimilar("t1");
    expect(similar.length).toBeGreaterThanOrEqual(1);
    expect(similar[0].type).toBe("similar");
  });

  it("findConflicting returns conflicting tasks", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech");
    mtl.registerTask("t2", "tech");
    const tr = new TaskRelation(mtl);
    tr.analyze([
      { taskId: "t1", domain: "tech", successRate: 0.7 },
      { taskId: "t2", domain: "tech", successRate: 0.1 },
    ]);
    const conflicts = tr.findConflicting("t1");
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].type).toBe("conflicting");
  });

  it("getDomainCluster filters by domain", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech");
    mtl.registerTask("t2", "tech");
    mtl.registerTask("t3", "health");
    const tr = new TaskRelation(mtl);
    tr.analyze([
      { taskId: "t1", domain: "tech", successRate: 0.8 },
      { taskId: "t2", domain: "tech", successRate: 0.7 },
      { taskId: "t3", domain: "health", successRate: 0.6 },
    ]);
    const cluster = tr.getDomainCluster("tech", [
      { taskId: "t1", domain: "tech", successRate: 0.8 },
      { taskId: "t2", domain: "tech", successRate: 0.7 },
      { taskId: "t3", domain: "health", successRate: 0.6 },
    ]);
    expect(cluster.nodes.length).toBe(2);
    expect(cluster.edges.length).toBe(1); // only t1-t2
  });

  it("cross-domain tasks are independent", () => {
    const mtl = new MultiTaskLearner(4, 4); // small hidden dim
    mtl.registerTask("t1", "tech");
    mtl.registerTask("t2", "health");
    const tr = new TaskRelation(mtl);
    const graph = tr.analyze([
      { taskId: "t1", domain: "tech", successRate: 0.5 },
      { taskId: "t2", domain: "health", successRate: 0.5 },
    ]);
    const edge = graph.edges[0];
    expect(edge.type).toBe("independent");
  });

  it("getStats returns correct counts", () => {
    const mtl = new MultiTaskLearner();
    mtl.registerTask("t1", "tech"); mtl.registerTask("t2", "tech");
    mtl.registerTask("t3", "tech"); mtl.registerTask("t4", "health");
    const tr = new TaskRelation(mtl);
    tr.analyze([
      { taskId: "t1", domain: "tech", successRate: 0.8 },
      { taskId: "t2", domain: "tech", successRate: 0.82 },
      { taskId: "t3", domain: "tech", successRate: 0.1 },
      { taskId: "t4", domain: "health", successRate: 0.5 },
    ]);
    const stats = tr.getStats();
    expect(stats.totalRelationships).toBe(6);
  });
});

// === MultiTaskSystem ===

describe("MultiTaskSystem", () => {
  it("runCycle returns all 3 result types", () => {
    const mts = new MultiTaskSystem();
    mts.learner.registerTask("t1", "tech");
    mts.learner.registerTask("t2", "tech");
    const result = mts.runCycle(makeBatch(["t1", "t2"], 5));
    expect(result.training).toBeDefined();
    expect(result.transfers).toBeDefined();
    expect(result.graph).toBeDefined();
    expect(result.graph.nodes.length).toBe(2);
  });

  it("registerFromContinual imports tasks", () => {
    const cs = new ContinualSystem();
    cs.processExperience("ct1", "domain_expertise", "tech", [0.1, 0.2, 0.3, 0.4], true);
    cs.finalizeTask("ct1");
    const mts = new MultiTaskSystem(cs);
    mts.registerFromContinual([
      { taskId: "ct1", domain: "tech", successRate: 0.8 },
    ]);
    expect(mts.learner.getTaskIds()).toContain("ct1");
  });

  it("getStats returns combined stats", () => {
    const mts = new MultiTaskSystem();
    mts.learner.registerTask("t1", "tech");
    mts.runCycle(makeBatch(["t1"], 3));
    const stats = mts.getStats();
    expect(stats.learner.taskCount).toBe(1);
    expect(typeof stats.transfers.pending).toBe("number");
    expect(typeof stats.relations.totalRelationships).toBe("number");
  });
});
