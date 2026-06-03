// claw-rl v5.6.0 — TaskAgnosticLearner (shared representation learning across tasks)

import type { ContinualSystem } from "../continual";

export interface TaskAgnosticModel {
  sharedWeights: number[][];   // averaged feature weights across tasks
  sharedBiases: number[];      // averaged feature biases
  domain: string;
  trainingTasks: number;
  lastUpdated: number;
}

export class TaskAgnosticLearner {
  private models: Map<string, TaskAgnosticModel> = new Map();
  private continualSystem: ContinualSystem;

  constructor(continualSystem: ContinualSystem) {
    this.continualSystem = continualSystem;
  }

  trainShared(domain: string, taskIds: string[]): TaskAgnosticModel {
    const tasks = this.continualSystem.learner.getAllTasks().filter((t) =>
      taskIds.includes(t.taskId) && t.domain === domain
    );

    if (tasks.length === 0) {
      const model: TaskAgnosticModel = {
        sharedWeights: [],
        sharedBiases: [],
        domain,
        trainingTasks: 0,
        lastUpdated: Date.now(),
      };
      this.models.set(domain, model);
      return model;
    }

    // Aggregate feature dimensions from completed tasks
    const dim = 4; // default feature dimension
    const sharedWeights: number[][] = [];
    for (let i = 0; i < dim; i++) sharedWeights.push(new Array(dim).fill(0));
    const sharedBiases = new Array(dim).fill(0);
    let totalWeight = 0;

    for (const task of tasks) {
      const w = task.successRate;
      const importance = task.ewcImportance.length > 0 ? task.ewcImportance : new Array(dim).fill(task.successRate);
      for (let i = 0; i < Math.min(dim, importance.length); i++) {
        for (let j = 0; j < dim; j++) sharedWeights[i][j] += w * importance[i];
        sharedBiases[i] += w * importance[i];
      }
      totalWeight += w;
    }

    if (totalWeight > 0) {
      for (let i = 0; i < dim; i++) {
        for (let j = 0; j < dim; j++) sharedWeights[i][j] /= totalWeight;
        sharedBiases[i] /= totalWeight;
      }
    }

    const model: TaskAgnosticModel = {
      sharedWeights,
      sharedBiases,
      domain,
      trainingTasks: tasks.length,
      lastUpdated: Date.now(),
    };
    this.models.set(domain, model);
    return model;
  }

  getShared(domain: string): TaskAgnosticModel | null {
    return this.models.get(domain) ?? null;
  }

  computeOverlap(newTaskFeatures: number[], domain: string): number {
    const model = this.models.get(domain);
    if (!model || model.sharedBiases.length === 0 || newTaskFeatures.length === 0) return 0;

    let dot = 0;
    let magA = 0;
    let magB = 0;
    const dim = Math.min(newTaskFeatures.length, model.sharedBiases.length);
    for (let i = 0; i < dim; i++) {
      dot += newTaskFeatures[i] * model.sharedBiases[i];
      magA += newTaskFeatures[i] * newTaskFeatures[i];
      magB += model.sharedBiases[i] * model.sharedBiases[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    if (denom === 0) return 0;
    return Math.max(0, dot / denom);
  }

  incorporate(model: TaskAgnosticModel, taskId: string): void {
    const existing = this.models.get(model.domain);
    if (!existing) {
      this.models.set(model.domain, { ...model, trainingTasks: 1, lastUpdated: Date.now() });
      return;
    }

    const total = existing.trainingTasks + 1;
    const dim = Math.min(existing.sharedBiases.length, model.sharedBiases.length);
    for (let i = 0; i < dim; i++) {
      existing.sharedBiases[i] = (existing.sharedBiases[i] * existing.trainingTasks + model.sharedBiases[i]) / total;
      for (let j = 0; j < dim; j++) {
        existing.sharedWeights[i][j] = (existing.sharedWeights[i][j] * existing.trainingTasks + model.sharedWeights[i][j]) / total;
      }
    }
    existing.trainingTasks = total;
    existing.lastUpdated = Date.now();
  }
}
