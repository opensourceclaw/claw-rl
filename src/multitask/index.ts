// claw-rl v5.8.0 — MultiTask System
// Exports all multitask modules

export { MultiTaskLearner, type TaskConfig, type MultiTaskResult } from "./learner";
export { KnowledgeTransfer, type TransferPlan } from "./transfer";
export { TaskRelation, type TaskRelationship, type TaskGraph } from "./relation";

// MultiTaskSystem - combines learner, transfer, and relation into one API
import { MultiTaskLearner } from "./learner";
import { KnowledgeTransfer } from "./transfer";
import { TaskRelation } from "./relation";

export class MultiTaskSystem {
  private _learner: MultiTaskLearner;
  private _transfer: KnowledgeTransfer;
  private _relation: TaskRelation;

  constructor() {
    this._learner = new MultiTaskLearner();
    this._transfer = new KnowledgeTransfer(this._learner);
    this._relation = new TaskRelation(this._learner);
  }

  getLearner() { return this._learner; }
  getTransfer() { return this._transfer; }
  getRelation() { return this._relation; }
}
