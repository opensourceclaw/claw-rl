// claw-rl v5.7.0 — SelfEvolver
// Evaluates current system state and proposes/reviews/records improvements.

import type { ContinualSystem } from "../continual";
import type { MetaSystem } from "../meta";

export interface EvolutionProposal {
  proposalId: string;
  target: "strategy" | "capability" | "learning_rate" | "exploration_rate";
  currentValue: number;
  proposedValue: number;
  reason: string;
  evidence: { metric: string; value: number; trend: string }[];
  risk: "low" | "medium" | "high";
  appliedAt: number | null;
  outcome: "success" | "failure" | "pending" | null;
}

export class SelfEvolver {
  private proposals: EvolutionProposal[] = [];
  private readonly minReviewInterval: number;
  private lastReviewAt: number = 0;

  constructor(
    private continualSystem: ContinualSystem,
    private metaSystem: MetaSystem,
    private muse?: any,
    minReviewInterval = 3600000
  ) {
    this.minReviewInterval = minReviewInterval;
  }

  review(currentMetrics: {
    totalTasks: number;
    avgSuccessRate: number;
    metaTrainLoss: number;
    exploreVsExploitRatio: number;
    knowledgeEntries: number;
  }): EvolutionProposal[] {
    if (Date.now() - this.lastReviewAt < this.minReviewInterval) {
      return [];
    }
    this.lastReviewAt = Date.now();
    const newProposals: EvolutionProposal[] = [];

    if (currentMetrics.exploreVsExploitRatio > 0.7) {
      newProposals.push(this._propose({
        target: "exploration_rate",
        currentValue: currentMetrics.exploreVsExploitRatio,
        proposedValue: 0.5,
        reason: "Exploration rate too high — shift toward exploitation",
        evidence: [{ metric: "explore_ratio", value: currentMetrics.exploreVsExploitRatio, trend: "high" }],
        risk: "low",
      }));
    }

    if (currentMetrics.metaTrainLoss > 0.5 && currentMetrics.totalTasks > 5) {
      newProposals.push(this._propose({
        target: "learning_rate",
        currentValue: 0.01,
        proposedValue: 0.005,
        reason: "Meta-learning loss plateaued — reduce learning rate",
        evidence: [{ metric: "meta_loss", value: currentMetrics.metaTrainLoss, trend: "high" }],
        risk: "medium",
      }));
    }

    if (currentMetrics.knowledgeEntries === 0 && currentMetrics.totalTasks > 10) {
      newProposals.push(this._propose({
        target: "capability",
        currentValue: 0,
        proposedValue: 1,
        reason: "No knowledge accumulated despite sufficient tasks — check ContinualSystem",
        evidence: [{ metric: "knowledge_entries", value: 0, trend: "low" }],
        risk: "high",
      }));
    }

    this.proposals.push(...newProposals);
    return newProposals;
  }

  applyProposal(proposalId: string): boolean {
    const prop = this.proposals.find((p) => p.proposalId === proposalId);
    if (!prop || prop.appliedAt) return false;
    prop.appliedAt = Date.now();
    return true;
  }

  recordOutcome(proposalId: string, success: boolean): void {
    const prop = this.proposals.find((p) => p.proposalId === proposalId);
    if (prop) prop.outcome = success ? "success" : "failure";
  }

  getPendingProposals(): EvolutionProposal[] {
    return this.proposals.filter((p) => !p.appliedAt);
  }

  getProposalHistory(): EvolutionProposal[] {
    return [...this.proposals];
  }

  private _propose(data: Omit<EvolutionProposal, "proposalId" | "appliedAt" | "outcome">): EvolutionProposal {
    return {
      proposalId: `evolve_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...data,
      appliedAt: null,
      outcome: "pending",
    };
  }
}
