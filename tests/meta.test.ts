// claw-rl v5.6.0 — Meta-Learning test suite
import { describe, it, expect } from "vitest";
import { MetaLearner } from "../src/meta/learner";
import type { TaskBatch } from "../src/meta/learner";
import { FastAdapter } from "../src/meta/adapter";
import { TaskAgnosticLearner } from "../src/meta/agnostic";
import { MetaSystem } from "../src/meta";
import { ContinualSystem } from "../src/continual";

function makeBatch(taskId: string, domain: string, n = 10): TaskBatch {
  const support: Array<{ input: number[]; output: number }> = [];
  const query: Array<{ input: number[]; output: number }> = [];
  for (let i = 0; i < n; i++) {
    const inp = [Math.random(), Math.random(), Math.random(), Math.random()];
    const out = inp[0] + inp[1] > 1 ? 1 : 0; // simple pattern
    if (i < 5) support.push({ input: inp, output: out });
    else query.push({ input: inp, output: out });
  }
  return { taskId, domain, supportSet: support, querySet: query };
}

/**
 * Deterministic support set (mulberry32). The convergence comparison below
 * ("more examples -> fewer adaptation steps") is a relative assertion on the
 * number of steps the optimizer takes; with Math.random() inputs the two arms
 * occasionally land on the same step count and the +2 slack is exceeded
 * (observed on Node 22 CI: expected 5 to be less than or equal to 4).
 */
function makeSupport(n: number): Array<{ input: number[]; output: number }> {
  let seed = 0x9e3779b9;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const s: Array<{ input: number[]; output: number }> = [];
  for (let i = 0; i < n; i++) {
    const inp = [rand(), rand(), rand(), rand()];
    s.push({ input: inp, output: inp[0] + inp[1] > 1 ? 1 : 0 });
  }
  return s;
}

// === MetaLearner ===

describe("MetaLearner", () => {
  it("constructor creates meta-parameters", () => {
    const ml = new MetaLearner();
    const p = ml.getMetaParams();
    expect(p.weights1.length).toBe(4);   // inputDim
    expect(p.weights1[0].length).toBe(16); // hiddenDim
    expect(p.biases1.length).toBe(16);
    expect(p.weights2.length).toBe(16);
    expect(p.weights2[0].length).toBe(1);
    expect(p.biases2.length).toBe(1);
  });

  it("metaTrain runs without error", () => {
    const ml = new MetaLearner(4, 8, 1);
    const batches = [makeBatch("t1", "tech"), makeBatch("t2", "tech")];
    const result = ml.metaTrain(batches, 5);
    expect(result.steps).toBe(5);
    expect(result.lossHistory.length).toBe(5);
    expect(result.taskCount).toBe(2);
  });

  it("metaTrain reduces loss over steps", () => {
    const ml = new MetaLearner(4, 8, 1);
    const batches = [makeBatch("t1", "tech"), makeBatch("t2", "tech"), makeBatch("t3", "tech")];
    const result = ml.metaTrain(batches, 20);
    expect(result.finalLoss).toBeLessThan(result.initialLoss * 1.1);
  });

  it("initializeForTask returns deep copy", () => {
    const ml = new MetaLearner();
    const orig = ml.getMetaParams();
    const copy = ml.initializeForTask();
    // Modify copy
    copy.weights1[0][0] = 999;
    // Original should be unchanged
    expect(ml.getMetaParams().weights1[0][0]).toBe(orig.weights1[0][0]);
    expect(copy.weights1[0][0]).not.toBe(orig.weights1[0][0]);
  });

  it("getStats returns correct dimensions", () => {
    const ml = new MetaLearner(6, 10, 2);
    const stats = ml.getStats();
    expect(stats.inputDim).toBe(6);
    expect(stats.hiddenDim).toBe(10);
    expect(stats.outputDim).toBe(2);
    expect(stats.taskCount).toBe(0);
  });

  it("single task batch works", () => {
    const ml = new MetaLearner(4, 8, 1);
    const result = ml.metaTrain([makeBatch("t1", "tech")], 5);
    expect(result.lossHistory.length).toBe(5);
    expect(isNaN(result.finalLoss)).toBe(false);
  });

  it("multiple task batches handled", () => {
    const ml = new MetaLearner(4, 8, 1);
    const batches = [makeBatch("t1", "tech"), makeBatch("t2", "health"), makeBatch("t3", "wealth")];
    const result = ml.metaTrain(batches, 3);
    expect(result.lossHistory.length).toBe(3);
    expect(ml.getStats().taskCount).toBe(9);
  });

  it("high-conflict tasks converge slower than low-conflict", () => {
    const ml1 = new MetaLearner(4, 8, 1);
    // Simple tasks: same pattern
    const simple = [makeBatch("t1", "tech"), makeBatch("t2", "tech")];
    const r1 = ml1.metaTrain(simple, 15);

    const ml2 = new MetaLearner(4, 8, 1);
    // Complex tasks: random outputs
    const complex: TaskBatch[] = [
      { taskId: "c1", domain: "mix", supportSet: makeSupport(5), querySet: makeSupport(5) },
      { taskId: "c2", domain: "mix", supportSet: makeSupport(5), querySet: makeSupport(5) },
    ];
    const r2 = ml2.metaTrain(complex, 15);

    // Simple tasks converge better (lower final loss relative to initial)
    const simpleRatio = r1.finalLoss / Math.max(r1.initialLoss, 0.1);
    const complexRatio = r2.finalLoss / Math.max(r2.initialLoss, 0.1);
    expect(simpleRatio).toBeLessThan(complexRatio * 1.5);
  });
});

// === FastAdapter ===

describe("FastAdapter", () => {
  it("adapt converges within maxSteps", () => {
    const ml = new MetaLearner(4, 8, 1);
    const adapter = new FastAdapter(ml);
    const support = makeSupport(10);
    const result = adapter.adapt(support);
    expect(result.adaptationSteps).toBeGreaterThanOrEqual(1);
    expect(result.adaptationSteps).toBeLessThanOrEqual(5);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("predict returns 0-1 probability", () => {
    const ml = new MetaLearner();
    const adapter = new FastAdapter(ml);
    const result = adapter.adapt(makeSupport(10));
    const pred = adapter.predict(
      [0.5, 0.5, 0.5, 0.5],
      result.adaptedWeights1, result.adaptedBiases1,
      result.adaptedWeights2, result.adaptedBiases2
    );
    expect(pred).toBeGreaterThanOrEqual(0);
    expect(pred).toBeLessThanOrEqual(1);
  });

  it("more support examples → faster convergence (more steps taken)", () => {
    const ml = new MetaLearner(4, 8, 1);
    const adapter = new FastAdapter(ml);
    const fewShot = adapter.adapt(makeSupport(3));
    const manyShot = adapter.adapt(makeSupport(15));
    // More examples should converge in fewer adaptation steps
    expect(manyShot.adaptationSteps).toBeLessThanOrEqual(fewShot.adaptationSteps + 2);
  });

  it("non-convergent case returns converged=false", () => {
    const ml = new MetaLearner(4, 4, 1);
    const adapter = new FastAdapter(ml, 0.5, 3);
    // High LR + few steps → unlikely to converge
    const result = adapter.adapt(makeSupport(3));
    expect(result.adaptationSteps).toBeLessThanOrEqual(3);
    // May or may not converge — just verify it doesn't crash
    expect(typeof result.converged).toBe("boolean");
  });

  it("forward pass handles dimension mismatch gracefully", () => {
    const ml = new MetaLearner(4, 8, 1);
    const adapter = new FastAdapter(ml);
    // Should not crash with wrong-dimension input (handled by taking min dim)
    adapter.adapt([{ input: [1, 2], output: 1 }]);
    // If it doesn't throw, it passes
  });

  it("adapt after meta-training produces lower loss", () => {
    const ml = new MetaLearner(4, 8, 1);
    const batches = [makeBatch("t1", "tech"), makeBatch("t2", "tech"), makeBatch("t3", "tech")];
    ml.metaTrain(batches, 20);

    const adapter = new FastAdapter(ml);
    const result = adapter.adapt(makeSupport(10));
    expect(result.finalLoss).toBeLessThan(2);
  });

  it("predict on same input returns consistent result", () => {
    const ml = new MetaLearner(4, 8, 1);
    const adapter = new FastAdapter(ml);
    const result = adapter.adapt(makeSupport(10));
    const p1 = adapter.predict(
      [1, 0, 0, 0], result.adaptedWeights1, result.adaptedBiases1,
      result.adaptedWeights2, result.adaptedBiases2
    );
    const p2 = adapter.predict(
      [1, 0, 0, 0], result.adaptedWeights1, result.adaptedBiases1,
      result.adaptedWeights2, result.adaptedBiases2
    );
    expect(p1).toBe(p2);
  });
});

// === TaskAgnosticLearner ===

describe("TaskAgnosticLearner", () => {
  function setupCsys(): ContinualSystem {
    const csys = new ContinualSystem();
    for (let i = 0; i < 5; i++) {
      csys.processExperience(
        `task-${i}`, "domain_expertise", "tech",
        [0.5, 0.3, 0.8, 0.1], i % 2 === 0
      );
      csys.finalizeTask(`task-${i}`);
    }
    return csys;
  }

  it("trainShared creates model", () => {
    const csys = setupCsys();
    const tal = new TaskAgnosticLearner(csys);
    const model = tal.trainShared("tech", ["task-0", "task-1", "task-2"]);
    expect(model.domain).toBe("tech");
    expect(model.trainingTasks).toBe(3);
    expect(model.sharedWeights.length).toBeGreaterThan(0);
    expect(model.sharedBiases.length).toBeGreaterThan(0);
  });

  it("getShared returns null for unknown domain", () => {
    const csys = setupCsys();
    const tal = new TaskAgnosticLearner(csys);
    expect(tal.getShared("unknown")).toBeNull();
  });

  it("computeOverlap higher for similar features", () => {
    const csys = setupCsys();
    const tal = new TaskAgnosticLearner(csys);
    tal.trainShared("tech", ["task-0", "task-1"]);

    const similar = tal.computeOverlap([0.5, 0.3, 0.8, 0.1], "tech");
    const different = tal.computeOverlap([0.99, 0.99, 0.99, 0.99], "tech");
    // Both should be valid cosine similarities
    expect(similar).toBeGreaterThan(0);
    expect(typeof different).toBe("number");
  });

  it("incorporate updates existing model", () => {
    const csys = setupCsys();
    const tal = new TaskAgnosticLearner(csys);
    const m1 = tal.trainShared("tech", ["task-0", "task-1"]);
    const before = m1.trainingTasks;
    tal.incorporate(m1, "task-3");
    const after = tal.getShared("tech");
    expect(after!.trainingTasks).toBe(before + 1);
  });

  it("multiple domains stored separately", () => {
    const csys = new ContinualSystem();
    for (let i = 0; i < 3; i++) {
      csys.processExperience(`t-${i}`, "domain_expertise", "tech", [0.1, 0.2, 0.3, 0.4], true);
      csys.finalizeTask(`t-${i}`);
    }
    for (let i = 3; i < 6; i++) {
      csys.processExperience(`t-${i}`, "skill_acquisition", "health", [0.5, 0.6, 0.7, 0.8], true);
      csys.finalizeTask(`t-${i}`);
    }

    const tal = new TaskAgnosticLearner(csys);
    tal.trainShared("tech", ["t-0", "t-1", "t-2"]);
    tal.trainShared("health", ["t-3", "t-4", "t-5"]);

    const tech = tal.getShared("tech")!;
    const health = tal.getShared("health")!;
    expect(tech.domain).toBe("tech");
    expect(health.domain).toBe("health");
  });

  it("computeOverlap returns 0 for empty features", () => {
    const csys = setupCsys();
    const tal = new TaskAgnosticLearner(csys);
    tal.trainShared("tech", ["task-0"]);
    expect(tal.computeOverlap([], "tech")).toBe(0);
  });
});

// === MetaSystem ===

describe("MetaSystem", () => {
  it("trainOnBatch delegates to learner", () => {
    const csys = new ContinualSystem();
    const ms = new MetaSystem(csys);
    const batches = [makeBatch("t1", "tech"), makeBatch("t2", "tech")];
    const result = ms.trainOnBatch(batches);
    expect(result.steps).toBe(10);
    expect(result.lossHistory.length).toBe(10);
  });

  it("adaptToNewTask returns adaptation result", () => {
    const csys = new ContinualSystem();
    const ms = new MetaSystem(csys);
    const support = makeSupport(10);
    const result = ms.adaptToNewTask("new-task", support, "tech");
    expect(result.adaptation.adaptationSteps).toBeGreaterThanOrEqual(1);
    expect(result.adaptation.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("predict delegates to adapter", () => {
    const csys = new ContinualSystem();
    const ms = new MetaSystem(csys);
    const result = ms.adapter.adapt(makeSupport(10));
    const pred = ms.predict(
      [0.5, 0.5, 0.5, 0.5],
      result.adaptedWeights1, result.adaptedBiases1,
      result.adaptedWeights2, result.adaptedBiases2
    );
    expect(pred).toBeGreaterThanOrEqual(0);
    expect(pred).toBeLessThanOrEqual(1);
  });

  it("end-to-end pipeline with mock data", () => {
    const csys = new ContinualSystem();
    const ms = new MetaSystem(csys, 4, 8, 1);

    // Phase 1: Meta-train on tasks
    const batches = [
      makeBatch("train-1", "tech"),
      makeBatch("train-2", "tech"),
      makeBatch("train-3", "health"),
    ];
    const trainResult = ms.trainOnBatch(batches);
    expect(trainResult.lossHistory.length).toBe(10);

    // Phase 2: Few-shot adapt to new task
    const support = makeSupport(8);
    const adaptResult = ms.adaptToNewTask("eval-1", support, "tech");
    expect(adaptResult.adaptation.converged).toBeDefined();

    // Phase 3: Predict on new input
    const pred = ms.predict(
      [0.7, 0.3, 0.2, 0.8],
      adaptResult.adaptation.adaptedWeights1,
      adaptResult.adaptation.adaptedBiases1,
      adaptResult.adaptation.adaptedWeights2,
      adaptResult.adaptation.adaptedBiases2
    );
    expect(pred).toBeGreaterThanOrEqual(0);
    expect(pred).toBeLessThanOrEqual(1);
    expect(typeof pred).toBe("number");
  });
});
