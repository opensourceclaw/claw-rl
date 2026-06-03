// claw-rl v5.5.0 — ContinualLearner
// Incrementally learns from new tasks without forgetting old ones.

import { ForgettingPreventer } from "./forgetting";
import { KnowledgeAccumulator } from "./knowledge";

export interface TaskSnapshot {
  taskId: string;
  taskType: "domain_expertise" | "skill_acquisition" | "pattern_discovery";
  domain: string;
  startTime: number;
  endTime: number | null;
  samplesCount: number;
  successRate: number;
  ewcImportance: number[];
  checkpointPath: string | null;
}

interface ActiveTask {
  snapshot: TaskSnapshot;
  successCount: number;
}

export class ContinualLearner {
  private tasks: Map<string, TaskSnapshot> = new Map();
  private activeTask: ActiveTask | null = null;
  private forgettingPreventer: ForgettingPreventer;
  private accumulator: KnowledgeAccumulator;
  private storagePath: string;

  constructor(
    forgettingPreventer?: ForgettingPreventer,
    accumulator?: KnowledgeAccumulator,
    storagePath = "continual_data"
  ) {
    this.forgettingPreventer = forgettingPreventer ?? new ForgettingPreventer();
    this.accumulator = accumulator ?? new KnowledgeAccumulator();
    this.storagePath = storagePath;
  }

  beginTask(
    taskId: string,
    taskType: TaskSnapshot["taskType"],
    domain: string
  ): void {
    const snapshot: TaskSnapshot = {
      taskId,
      taskType,
      domain,
      startTime: Date.now(),
      endTime: null,
      samplesCount: 0,
      successRate: 0,
      ewcImportance: [],
      checkpointPath: null,
    };
    this.activeTask = { snapshot, successCount: 0 };
    this.tasks.set(taskId, snapshot);
  }

  observe(taskId: string, success: boolean, features?: number[]): void {
    if (!this.activeTask || this.activeTask.snapshot.taskId !== taskId) {
      const existing = this.tasks.get(taskId);
      if (existing) {
        const sc = existing.successRate * existing.samplesCount;
        existing.samplesCount++;
        existing.successRate = (sc + (success ? 1 : 0)) / existing.samplesCount;
        if (features && features.length > 0) {
          this.forgettingPreventer.updateImportance(taskId, features, success);
        }
      }
      return;
    }

    const snap = this.activeTask.snapshot;
    snap.samplesCount++;
    if (success) this.activeTask.successCount++;
    snap.successRate = this.activeTask.successCount / snap.samplesCount;

    if (features && features.length > 0) {
      this.forgettingPreventer.updateImportance(taskId, features, success);
    }
  }

  endTask(taskId: string): TaskSnapshot {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error(`Task ${taskId} not found`);

    task.endTime = Date.now();
    task.ewcImportance = this.forgettingPreventer.computeFisher(taskId);
    this.accumulator.storeKnowledge(taskId, task);

    if (this.activeTask?.snapshot.taskId === taskId) {
      this.activeTask = null;
    }

    return { ...task };
  }

  getTaskCount(): number {
    return this.tasks.size;
  }

  getTasksByDomain(domain: string): TaskSnapshot[] {
    return [...this.tasks.values()].filter((t) => t.domain === domain);
  }

  getAllTasks(): TaskSnapshot[] {
    return [...this.tasks.values()];
  }
}
