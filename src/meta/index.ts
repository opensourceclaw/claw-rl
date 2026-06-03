// claw-rl v5.6.0 — MetaSystem orchestrator (Meta-Learning)
// Learns how to learn: MAML-inspired meta-training + few-shot adaptation.

import { MetaLearner } from "./learner";
import type { TaskBatch, MetaTrainResult } from "./learner";
import { FastAdapter } from "./adapter";
import type { AdaptationResult } from "./adapter";
import { TaskAgnosticLearner } from "./agnostic";
import type { TaskAgnosticModel } from "./agnostic";
import type { ContinualSystem } from "../continual";

export class MetaSystem {
  readonly learner: MetaLearner;
  readonly adapter: FastAdapter;
  readonly agnosticLearner: TaskAgnosticLearner;

  constructor(continualSystem: ContinualSystem, inputDim = 4, hiddenDim = 16, outputDim = 1) {
    this.learner = new MetaLearner(inputDim, hiddenDim, outputDim);
    this.adapter = new FastAdapter(this.learner);
    this.agnosticLearner = new TaskAgnosticLearner(continualSystem);
  }

  trainOnBatch(batches: TaskBatch[]): MetaTrainResult {
    return this.learner.metaTrain(batches);
  }

  adaptToNewTask(taskId: string, supportSet: Array<{ input: number[]; output: number }>, domain: string): {
    adaptation: AdaptationResult;
    sharedOverlap: number;
  } {
    const adaptation = this.adapter.adapt(supportSet);
    const shared = this.agnosticLearner.getShared(domain);
    const sharedOverlap = shared
      ? this.agnosticLearner.computeOverlap(
          supportSet.length > 0 ? supportSet[0].input : [],
          domain
        )
      : 0;
    return { adaptation, sharedOverlap };
  }

  predict(input: number[], w1: number[][], b1: number[], w2: number[][], b2: number[]): number {
    return this.adapter.predict(input, w1, b1, w2, b2);
  }
}

export { MetaLearner } from "./learner";
export type { TaskBatch, MetaParameters, MetaTrainResult } from "./learner";
export { FastAdapter } from "./adapter";
export type { AdaptationResult } from "./adapter";
export { TaskAgnosticLearner } from "./agnostic";
export type { TaskAgnosticModel } from "./agnostic";
