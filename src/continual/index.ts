// claw-rl v5.5.0 — ContinualSystem orchestrator
// Full pipeline: learn from experience with forgetting prevention.

import { ContinualLearner } from "./learner";
import type { TaskSnapshot } from "./learner";
import { ForgettingPreventer } from "./forgetting";
import { KnowledgeAccumulator } from "./knowledge";
import type { KnowledgeEntry } from "./knowledge";

export class ContinualSystem {
  readonly learner: ContinualLearner;
  readonly forgettingPreventer: ForgettingPreventer;
  readonly accumulator: KnowledgeAccumulator;

  constructor(
    forgettingPreventer?: ForgettingPreventer,
    accumulator?: KnowledgeAccumulator,
    storagePath?: string
  ) {
    this.forgettingPreventer = forgettingPreventer ?? new ForgettingPreventer();
    this.accumulator = accumulator ?? new KnowledgeAccumulator();
    this.learner = new ContinualLearner(
      this.forgettingPreventer,
      this.accumulator,
      storagePath
    );
  }

  processExperience(
    taskId: string,
    taskType: TaskSnapshot["taskType"],
    domain: string,
    features: number[],
    success: boolean
  ): void {
    if (!this.learner.getAllTasks().some((t) => t.taskId === taskId)) {
      this.learner.beginTask(taskId, taskType, domain);
    }
    this.learner.observe(taskId, success, features);
  }

  finalizeTask(taskId: string): TaskSnapshot {
    return this.learner.endTask(taskId);
  }

  getRelevantKnowledge(domain: string): {
    knowledge: KnowledgeEntry[];
    replaySamples: number;
    ewcPenalty: number;
    totalTasks: number;
  } {
    return {
      knowledge: this.accumulator.retrieve(domain),
      replaySamples: this.forgettingPreventer.sampleReplay(5).length,
      ewcPenalty: this.forgettingPreventer.ewcLambda,
      totalTasks: this.learner.getTaskCount(),
    };
  }
}

export { ContinualLearner } from "./learner";
export type { TaskSnapshot } from "./learner";
export { ForgettingPreventer } from "./forgetting";
export type { ImportanceEstimate } from "./forgetting";
export { KnowledgeAccumulator } from "./knowledge";
export type { KnowledgeEntry } from "./knowledge";
