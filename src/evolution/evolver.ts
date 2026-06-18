// claw-rl v5.7.0 — SelfEvolver
import type { ContinualSystem } from "../continual";
import type { MetaSystem } from "../meta";

export interface EvoProposal {
  proposalId: string;
  target: string;
  description: string;
  appliedAt: number | null;
  outcome?: "success" | "failure";
}

export class SelfEvolver {
  private proposals: EvoProposal[] = [];
  private lastReview = 0;

  constructor(
    private cs: ContinualSystem,
    private ms: MetaSystem,
    private expander?: unknown,
    private minReviewInterval: number = 0,
  ) {}

  review(metrics: Record<string, number>): EvoProposal[] {
    const now = Date.now();
    if (now - this.lastReview < this.minReviewInterval) return [];
    this.lastReview = now;

    const proposals: EvoProposal[] = [];
    const id = () => `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if ((metrics.exploreVsExploitRatio ?? 0) > 0.7) {
      proposals.push({ proposalId: id(), target: "exploration_rate", description: "Reduce exploration rate", appliedAt: null });
    }
    if ((metrics.metaTrainLoss ?? 0) > 0.5) {
      proposals.push({ proposalId: id(), target: "learning_rate", description: "Reduce learning rate", appliedAt: null });
    }
    if ((metrics.knowledgeEntries ?? 999) < 3 && (metrics.totalTasks ?? 0) > 10) {
      proposals.push({ proposalId: id(), target: "capability", description: "Expand capability", appliedAt: null });
    }
    this.proposals.push(...proposals);
    return proposals;
  }

  applyProposal(proposalId: string): void {
    const p = this.proposals.find((pp) => pp.proposalId === proposalId);
    if (p) p.appliedAt = Date.now();
  }

  recordOutcome(proposalId: string, success: boolean): void {
    const p = this.proposals.find((pp) => pp.proposalId === proposalId);
    if (p) p.outcome = success ? "success" : "failure";
  }

  getPendingProposals(): EvoProposal[] {
    return this.proposals.filter((p) => p.appliedAt === null);
  }

  getProposalHistory(): EvoProposal[] {
    return [...this.proposals];
  }
}
