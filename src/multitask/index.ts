// claw-rl v5.8.0 — MultiTaskSystem orchestrator (Multi-Task Learning)
// Joint training + knowledge transfer + task relationship discovery.

import { MultiTaskLearner } from "./learner";
import type { MultiTaskResult } from "./learner";
import { KnowledgeTransfer } from "./transfer";
import type { TransferPlan } from "./transfer";
import { TaskRelation } from "./relation";
import type { TaskGraph } from "./relation";
import type { ContinualSystem } from "../continual";

export class MultiTaskSystem {
  readonly learner: MultiTaskLearner;
  readonly transfer: KnowledgeTransfer;
  readonly relation: TaskRelation;

  constructor(continualSystem?: ContinualSystem, inputDim = 4, hiddenDim = 16) {
    this.learner = new MultiTaskLearner(inputDim, hiddenDim);
    this.transfer = new KnowledgeTransfer(this.learner);
    this.relation = new TaskRelation(this.learner, continualSystem);
  }

  runCycle(
    batch: Map<string, Array<{ input: number[]; output: number }>>
  ): { training: MultiTaskResult; transfers: TransferPlan[]; graph: TaskGraph } {
    const taskList = [...batch.keys()].map((taskId) => {
      const cfg = (this.learner as any).tasks.get(taskId);
      return { taskId, domain: cfg?.domain ?? "unknown", successRate: cfg?.successRate ?? 0, samples: cfg?.samples ?? 0 };
    });

    const graph = this.relation.analyze(taskList);
    const transfers = this.transfer.proposeTransfer(taskList);

    for (const plan of transfers.filter((t) => t.transferStrength > 0.5)) {
      this.transfer.applyTransfer(plan);
    }

    const training = this.learner.trainBatch(batch);
    return { training, transfers, graph };
  }

  registerFromContinual(tasks: Array<{ taskId: string; domain: string; successRate: number }>): void {
    for (const t of tasks) this.learner.registerTask(t.taskId, t.domain, t.successRate);
  }

  getStats(): {
    learner: { taskCount: number; sharedDim: number };
    transfers: { pending: number; completed: number };
    relations: { total: number; similar: number; conflicting: number };
  } {
    return {
      learner: this.learner.getStats(),
      transfers: { pending: this.transfer.getPendingTransfers().length, completed: this.transfer.getTransferHistory().length },
      relations: (() => { const s = this.relation.getStats(); return { total: s.totalRelationships, similar: s.similar, conflicting: s.conflicting }; })(),
    };
  }
}

export { MultiTaskLearner } from "./learner";
export type { TaskConfig, MultiTaskResult } from "./learner";
export { KnowledgeTransfer } from "./transfer";
export type { TransferPlan } from "./transfer";
export { TaskRelation } from "./relation";
export type { TaskRelationship, TaskGraph } from "./relation";
