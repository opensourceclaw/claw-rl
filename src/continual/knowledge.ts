// claw-rl v5.5.0 — KnowledgeAccumulator
// Cross-task knowledge distillation and structured storage.

import type { TaskSnapshot } from "./learner";

export interface KnowledgeEntry {
  taskId: string;
  keyInsights: string;
  domain: string;
  successRate: number;
  relatedTasks: string[];
  timestamp: number;
}

export class KnowledgeAccumulator {
  private entries: Map<string, KnowledgeEntry> = new Map();
  private storagePath: string;

  constructor(storagePath = "continual_data/knowledge") {
    this.storagePath = storagePath;
  }

  storeKnowledge(taskId: string, task: TaskSnapshot): void {
    const related = this.findRelated(taskId, task.domain);

    const entry: KnowledgeEntry = {
      taskId,
      keyInsights: `${task.taskType} task in ${task.domain}: ${task.samplesCount} samples, ${Math.round(task.successRate * 100)}% success`,
      domain: task.domain,
      successRate: task.successRate,
      relatedTasks: related,
      timestamp: Date.now(),
    };

    this.entries.set(taskId, entry);
  }

  retrieve(domain: string, minSuccessRate = 0): KnowledgeEntry[] {
    return [...this.entries.values()]
      .filter((e) => e.domain === domain && e.successRate >= minSuccessRate)
      .sort((a, b) => b.successRate - a.successRate);
  }

  getTransferCandidates(domain: string): KnowledgeEntry[] {
    return this.retrieve(domain, 0.5);
  }

  getAll(): KnowledgeEntry[] {
    return [...this.entries.values()];
  }

  private findRelated(taskId: string, domain: string): string[] {
    return [...this.entries.keys()]
      .filter((id) => {
        if (id === taskId) return false;
        const entry = this.entries.get(id);
        return entry && entry.domain === domain;
      })
      .slice(0, 5);
  }
}
