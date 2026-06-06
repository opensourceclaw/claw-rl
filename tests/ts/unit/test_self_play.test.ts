/**
 * test_self_play — TS conversion of tests/unit/self_play/test_*.py
 */
import { describe, it, expect } from "vitest";

interface Proposal { id: string; action: string; confidence: number; reasoning: string; }
interface Solution { proposalId: string; success: boolean; reward: number; }
interface Judgment { proposalId: string; score: number; feedback: string; }

class Proposer {
  propose(context: string): Proposal[] {
    return [
      { id: "p1", action: "refactor code", confidence: 0.8, reasoning: `${context} needs cleanup` },
      { id: "p2", action: "add tests", confidence: 0.9, reasoning: `${context} lacks coverage` },
      { id: "p3", action: "deploy", confidence: 0.6, reasoning: `${context} is ready` },
    ];
  }
}

class Solver {
  solve(proposal: Proposal): Solution {
    return { proposalId: proposal.id, success: proposal.confidence > 0.7, reward: proposal.confidence };
  }
}

class Judge {
  evaluate(solutions: Solution[]): Judgment[] {
    return solutions.map(s => ({
      proposalId: s.proposalId,
      score: s.success ? 0.8 : 0.2,
      feedback: s.success ? "good solution" : "needs improvement",
    }));
  }
}

describe("Self-Play Pipeline", () => {
  it("proposer generates proposals", () => {
    const p = new Proposer();
    const proposals = p.propose("legacy module");
    expect(proposals.length).toBeGreaterThanOrEqual(2);
    expect(proposals[0].id).toBeDefined();
  });

  it("solver evaluates proposals", () => {
    const solver = new Solver();
    const result = solver.solve({ id: "p1", action: "test", confidence: 0.85, reasoning: "needed" });
    expect(result.success).toBe(true);
    expect(result.reward).toBe(0.85);
  });

  it("solver rejects low-confidence proposals", () => {
    const solver = new Solver();
    const result = solver.solve({ id: "p2", action: "test", confidence: 0.3, reasoning: "risky" });
    expect(result.success).toBe(false);
  });

  it("judge scores solutions", () => {
    const judge = new Judge();
    const results = judge.evaluate([
      { proposalId: "p1", success: true, reward: 0.9 },
      { proposalId: "p2", success: false, reward: 0.1 },
    ]);
    expect(results).toHaveLength(2);
    expect(results[0].score).toBeGreaterThan(results[1].score);
  });
});
