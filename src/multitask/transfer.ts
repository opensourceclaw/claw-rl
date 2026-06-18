// claw-rl v5.8.0 — KnowledgeTransfer
// Transfers knowledge from well-learned source tasks to new target tasks.

import type { MultiTaskLearner } from "./learner";

export interface TransferPlan {
  sourceTaskId: string;
  targetTaskId: string;
  sourceDomain: string;
  targetDomain: string;
  transferStrength: number;
  expectedBoost: number;
  reason: string;
}

export class KnowledgeTransfer {
  private transfers: TransferPlan[] = [];
  private transferHistory: Array<{ plan: TransferPlan; actualBoost: number }> = [];

  constructor(private multiTaskLearner: MultiTaskLearner) {}

  proposeTransfer(
    allTasks: Array<{ taskId: string; domain: string; successRate: number; samples: number }>
  ): TransferPlan[] {
    const plans: TransferPlan[] = [];

    for (const target of allTasks) {
      if (target.samples >= 10) continue;

      const candidates = allTasks
        .filter((s) => s.taskId !== target.taskId && s.successRate > 0.7)
        .sort((a, b) => this._scoreSource(a, target) - this._scoreSource(b, target));

      if (candidates.length === 0) continue;

      const source = candidates[candidates.length - 1];
      const strength = this._computeTransferStrength(source, target);
      const boost = strength * 0.2;

      plans.push({
        sourceTaskId: source.taskId,
        targetTaskId: target.taskId,
        sourceDomain: source.domain,
        targetDomain: target.domain,
        transferStrength: strength,
        expectedBoost: boost,
        reason: `Transfer from ${source.domain} (${(source.successRate * 100).toFixed(0)}%) ` +
                `to ${target.domain} (${target.samples} samples) — strength ${(strength * 100).toFixed(0)}%`,
      });
    }

    this.transfers = plans;
    return plans;
  }

  applyTransfer(plan: TransferPlan): boolean {
    const sourceHead = (this.multiTaskLearner as any).taskHeads?.get(plan.sourceTaskId);
    if (!sourceHead) return false;
    const transferred = sourceHead.map((w: number[]) => [w[0] + (Math.random() - 0.5) * 0.05]);
    (this.multiTaskLearner as any).taskHeads?.set(plan.targetTaskId, transferred);
    this.transferHistory.push({ plan, actualBoost: 0 });
    return true;
  }

  recordBoost(targetTaskId: string, beforeSuccess: number, afterSuccess: number): void {
    const entry = this.transferHistory.find(
      (h) => h.plan.targetTaskId === targetTaskId && h.actualBoost === 0
    );
    if (entry) entry.actualBoost = afterSuccess - beforeSuccess;
  }

  getTransferHistory(): Array<{ plan: TransferPlan; actualBoost: number }> {
    return [...this.transferHistory];
  }

  getPendingTransfers(): TransferPlan[] {
    return this.transfers.filter(
      (t) => !this.transferHistory.some((h) => h.plan.targetTaskId === t.targetTaskId)
    );
  }

  private _scoreSource(
    source: { taskId: string; domain: string; successRate: number },
    target: { taskId: string; domain: string }
  ): number {
    let score = source.successRate * 10;
    if (source.domain === target.domain) score += 5;
    return score;
  }

  private _computeTransferStrength(
    source: { successRate: number },
    target: { samples: number }
  ): number {
    return source.successRate * (0.5 + Math.max(0, 1 - target.samples / 10) * 0.5);
  }
}
