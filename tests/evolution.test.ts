// claw-rl v5.7.0 — Self-Evolution test suite
import { describe, it, expect } from "vitest";
import { SelfEvolver } from "../src/evolution/evolver";
import { StrategyOptimizer } from "../src/evolution/optimizer";
import { CapabilityExpander } from "../src/evolution/expander";
import { EvolutionSystem } from "../src/evolution";
import { ContinualSystem } from "../src/continual";
import { MetaSystem } from "../src/meta";

function makeMetrics(overrides: Partial<{
  totalTasks: number; avgSuccessRate: number; metaTrainLoss: number;
  exploreVsExploitRatio: number; knowledgeEntries: number;
}> = {}): {
  totalTasks: number; avgSuccessRate: number; metaTrainLoss: number;
  exploreVsExploitRatio: number; knowledgeEntries: number;
} {
  return {
    totalTasks: 20, avgSuccessRate: 0.6, metaTrainLoss: 0.3,
    exploreVsExploitRatio: 0.5, knowledgeEntries: 5,
    ...overrides,
  };
}

// === SelfEvolver ===

describe("SelfEvolver", () => {
  it("review returns proposals when metrics are poor", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    const metrics = makeMetrics({ exploreVsExploitRatio: 0.9, metaTrainLoss: 0.8, knowledgeEntries: 0, totalTasks: 20 });
    const proposals = ev.review(metrics);
    expect(proposals.length).toBeGreaterThanOrEqual(1);
  });

  it("review returns empty when metrics are good", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    const proposals = ev.review(makeMetrics());
    expect(proposals.length).toBe(0);
  });

  it("review detects high exploration rate", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    const proposals = ev.review(makeMetrics({ exploreVsExploitRatio: 0.9 }));
    expect(proposals.some((p) => p.target === "exploration_rate")).toBe(true);
  });

  it("review detects high meta loss", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    const proposals = ev.review(makeMetrics({ metaTrainLoss: 0.8, totalTasks: 10 }));
    expect(proposals.some((p) => p.target === "learning_rate")).toBe(true);
  });

  it("review detects missing knowledge", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    const proposals = ev.review(makeMetrics({ knowledgeEntries: 0, totalTasks: 15 }));
    expect(proposals.some((p) => p.target === "capability")).toBe(true);
  });

  it("applyProposal marks as applied", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    ev.review(makeMetrics({ exploreVsExploitRatio: 0.9 }));
    const pending = ev.getPendingProposals();
    expect(pending.length).toBe(1);
    expect(pending[0].appliedAt).toBeNull();
    ev.applyProposal(pending[0].proposalId);
    expect(ev.getPendingProposals().length).toBe(0);
  });

  it("recordOutcome tracks success and failure", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    ev.review(makeMetrics({ exploreVsExploitRatio: 0.9 }));
    const pid = ev.getPendingProposals()[0].proposalId;
    ev.applyProposal(pid);
    ev.recordOutcome(pid, true);
    const history = ev.getProposalHistory();
    expect(history[0].outcome).toBe("success");
  });

  it("getPendingProposals filters applied", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 0);
    ev.review(makeMetrics({ exploreVsExploitRatio: 0.9, metaTrainLoss: 0.8, totalTasks: 10 }));
    const all = ev.getProposalHistory();
    expect(all.length).toBe(2);
    all.forEach((p) => ev.applyProposal(p.proposalId));
    expect(ev.getPendingProposals().length).toBe(0);
  });

  it("review respects minReviewInterval", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const ev = new SelfEvolver(cs, ms, undefined, 3600000);
    const r1 = ev.review(makeMetrics({ exploreVsExploitRatio: 0.9 }));
    expect(r1.length).toBeGreaterThan(0);
    const r2 = ev.review(makeMetrics({ metaTrainLoss: 0.8, totalTasks: 10 }));
    expect(r2.length).toBe(0); // too soon
  });
});

// === StrategyOptimizer ===

describe("StrategyOptimizer", () => {
  it("getConfig returns current config", () => {
    const so = new StrategyOptimizer();
    const cfg = so.getConfig();
    expect(cfg.explorationRate).toBe(0.3);
    expect(cfg.learningRate).toBe(0.01);
  });

  it("recordPerformance stores history", () => {
    const so = new StrategyOptimizer();
    so.recordPerformance(0.5);
    so.recordPerformance(0.6);
    expect(so.getHistory().length).toBe(2);
  });

  it("optimize returns null with < 2 records", () => {
    const so = new StrategyOptimizer();
    so.recordPerformance(0.5);
    expect(so.optimize()).toBeNull();
  });

  it("optimize returns null when success > 70%", () => {
    const so = new StrategyOptimizer();
    so.recordPerformance(0.8);
    so.recordPerformance(0.9);
    expect(so.optimize()).toBeNull();
  });

  it("optimize increases exploration when low success", () => {
    const so = new StrategyOptimizer();
    so.recordPerformance(0.3);
    so.recordPerformance(0.2);
    const result = so.optimize()!;
    expect(result).not.toBeNull();
    expect(result.after.explorationRate).toBeGreaterThan(result.before.explorationRate);
  });

  it("optimize decreases exploration when high success", () => {
    const so = new StrategyOptimizer({ explorationRate: 0.35 });
    so.recordPerformance(0.65);
    so.recordPerformance(0.68);
    const result = so.optimize()!;
    expect(result).not.toBeNull();
    expect(result.after.explorationRate).toBeLessThan(result.before.explorationRate);
  });

  it("optimize strengthens EWC when struggling", () => {
    const so = new StrategyOptimizer();
    so.recordPerformance(0.3);
    so.recordPerformance(0.4);
    const result = so.optimize()!;
    expect(result).not.toBeNull();
    expect(result.after.ewcLambda).toBeGreaterThan(result.before.ewcLambda);
  });

  it("reset clears state", () => {
    const so = new StrategyOptimizer();
    so.recordPerformance(0.5);
    so.recordPerformance(0.6);
    so.optimize();
    so.reset();
    expect(so.getHistory().length).toBe(0);
    expect(so.getConfig().explorationRate).toBe(0.3);
  });
});

// === CapabilityExpander ===

describe("CapabilityExpander", () => {
  it("scanGaps returns gaps for domains with few tasks", () => {
    const cs = new ContinualSystem();
    // Only 2 tasks for 'tech' → insufficient
    cs.processExperience("t1", "domain_expertise", "tech", [0.1, 0.2, 0.3, 0.4], true);
    cs.finalizeTask("t1");
    cs.processExperience("t2", "domain_expertise", "tech", [0.5, 0.6, 0.7, 0.8], false);
    cs.finalizeTask("t2");

    const expander = new CapabilityExpander(undefined, cs);
    const gaps = expander.scanGaps(["tech"]);
    expect(gaps.length).toBe(1);
    expect(gaps[0].gapType).toBe("insufficient_samples");
    expect(gaps[0].priority).toBe("high");
  });

  it("scanGaps returns empty for healthy domains", () => {
    const cs = new ContinualSystem();
    for (let i = 0; i < 10; i++) {
      cs.processExperience(`t${i}`, "domain_expertise", "tech", [0.1, 0.2, 0.3, 0.4], true);
      cs.finalizeTask(`t${i}`);
    }
    const expander = new CapabilityExpander(undefined, cs);
    expect(expander.scanGaps(["tech"]).length).toBe(0);
  });

  it("proposeExpansion generates proposals from gaps", () => {
    const expander = new CapabilityExpander();
    const gaps = expander.scanGaps(["unknown_domain"]);
    const proposals = expander.proposeExpansion(gaps);
    expect(proposals.length).toBe(1);
    expect(proposals[0].domain).toBe("unknown_domain");
    expect(proposals[0].priority).toBe("high");
    expect(proposals[0].estimatedDifficulty).toBe(0.4);
  });

  it("findCompoundGaps returns only high-priority", () => {
    const cs = new ContinualSystem();
    // tech: 2 tasks (high), health: 7 tasks (none)
    for (let i = 0; i < 2; i++) {
      cs.processExperience(`t${i}`, "domain_expertise", "tech", [0.1, 0.2, 0.3, 0.4], true);
      cs.finalizeTask(`t${i}`);
    }
    for (let i = 0; i < 7; i++) {
      cs.processExperience(`h${i}`, "domain_expertise", "health", [0.5, 0.6, 0.7, 0.8], true);
      cs.finalizeTask(`h${i}`);
    }

    const expander = new CapabilityExpander(undefined, cs);
    const compound = expander.findCompoundGaps(["tech", "health"]);
    expect(compound.length).toBe(1);
    expect(compound[0].domain).toBe("tech");
  });

  it("MUSE integration scans via evaluate when available", () => {
    const mockMuse = {
      evaluate: (domain: string) => ({
        estimate: { successRate: 0.2, sampleCount: 2, confidence: 0.1 },
        boundary: {
          withinBoundary: false,
          domain,
          gapType: "insufficient_samples",
          gapDetails: "Only 2 samples",
          recommendation: "Route to neoclaw",
        },
      }),
    };
    const expander = new CapabilityExpander(mockMuse);
    const gaps = expander.scanGaps(["tech"]);
    expect(gaps.length).toBe(1);
    expect(gaps[0].gapType).toBe("insufficient_samples");
    expect(gaps[0].potentialGain).toBeCloseTo(0.8, 1);
  });
});

// === EvolutionSystem ===

describe("EvolutionSystem", () => {
  it("runCycle returns all 3 result types", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const es = new EvolutionSystem(cs, ms);

    // Feed some data to trigger proposals
    const metrics = makeMetrics({ exploreVsExploitRatio: 0.9, metaTrainLoss: 0.8, totalTasks: 15, knowledgeEntries: 0 });
    const result = es.runCycle(metrics, ["tech", "health"]);

    expect(result.proposals).toBeDefined();
    expect(result.optimization).toBeDefined();
    expect(result.expansions).toBeDefined();
  });

  it("recordTrainingResult stores in optimizer", () => {
    const cs = new ContinualSystem();
    const ms = new MetaSystem(cs);
    const es = new EvolutionSystem(cs, ms);
    es.recordTrainingResult(0.5);
    es.recordTrainingResult(0.3);
    es.recordTrainingResult(0.4);
    // After 3 records, optimizer should have history
    const result = es.runCycle(makeMetrics({ totalTasks: 3, avgSuccessRate: 0.4 }), ["tech"]);
    expect(result.optimization).not.toBeNull();
  });

  it("end-to-end: full evolution cycle", () => {
    const cs = new ContinualSystem();
    // Add some tasks to ContinualSystem
    for (let i = 0; i < 5; i++) {
      cs.processExperience(`t${i}`, "domain_expertise", "tech", [0.1, 0.2, 0.3, 0.4], i % 2 === 0);
      cs.finalizeTask(`t${i}`);
    }
    // Only 3 health tasks
    for (let i = 0; i < 3; i++) {
      cs.processExperience(`h${i}`, "domain_expertise", "health", [0.5, 0.6, 0.7, 0.8], true);
      cs.finalizeTask(`h${i}`);
    }

    const ms = new MetaSystem(cs);
    const es = new EvolutionSystem(cs, ms);

    es.recordTrainingResult(0.4);
    es.recordTrainingResult(0.35);

    const metrics = makeMetrics({
      totalTasks: 8, avgSuccessRate: 0.4,
      metaTrainLoss: 0.8, exploreVsExploitRatio: 0.9,
      knowledgeEntries: 0,
    });

    const result = es.runCycle(metrics, ["tech", "health", "wealth"]);

    // Proposals expected from high explore + high meta loss + no knowledge
    expect(result.proposals.length).toBeGreaterThanOrEqual(1);
    // Optimization expected from low success rate
    expect(result.optimization).not.toBeNull();
    // Expansions expected from health (3 tasks) and wealth (0 tasks)
    expect(result.expansions.length).toBeGreaterThanOrEqual(1);
  });
});
