// claw-rl v5.8.0 — TaskRelation
// Discovers and models relationships between tasks (similarity, conflict, independence).

import type { MultiTaskLearner } from "./learner";
import type { ContinualSystem } from "../continual";

export interface TaskRelationship {
  taskA: string;
  taskB: string;
  type: "similar" | "conflicting" | "independent";
  strength: number;
  evidence: string;
}

export interface TaskGraph {
  nodes: Array<{ taskId: string; domain: string; successRate: number }>;
  edges: TaskRelationship[];
}

export class TaskRelation {
  private relationships: TaskRelationship[] = [];

  constructor(
    private multiTaskLearner: MultiTaskLearner,
    private continualSystem?: ContinualSystem
  ) {}

  analyze(allTasks: Array<{ taskId: string; domain: string; successRate: number }>): TaskGraph {
    this.relationships = [];
    for (let i = 0; i < allTasks.length; i++) {
      for (let j = i + 1; j < allTasks.length; j++) {
        const rel = this._compare(allTasks[i], allTasks[j]);
        if (rel) this.relationships.push(rel);
      }
    }
    return { nodes: allTasks, edges: this.relationships };
  }

  findSimilar(taskId: string, minStrength = 0.3): TaskRelationship[] {
    return this.relationships.filter(
      (r) =>
        (r.taskA === taskId || r.taskB === taskId) &&
        r.type === "similar" &&
        r.strength >= minStrength
    );
  }

  findConflicting(taskId: string, minStrength = 0.3): TaskRelationship[] {
    return this.relationships.filter(
      (r) =>
        (r.taskA === taskId || r.taskB === taskId) &&
        r.type === "conflicting" &&
        r.strength >= minStrength
    );
  }

  getDomainCluster(
    domain: string,
    allTasks: Array<{ taskId: string; domain: string; successRate: number }>
  ): TaskGraph {
    const domainTasks = allTasks.filter((t) => t.domain === domain);
    const domainIds = new Set(domainTasks.map((t) => t.taskId));
    return {
      nodes: domainTasks,
      edges: this.relationships.filter((r) => domainIds.has(r.taskA) && domainIds.has(r.taskB)),
    };
  }

  getStats(): { totalRelationships: number; similar: number; conflicting: number; independent: number } {
    return {
      totalRelationships: this.relationships.length,
      similar: this.relationships.filter((r) => r.type === "similar").length,
      conflicting: this.relationships.filter((r) => r.type === "conflicting").length,
      independent: this.relationships.filter((r) => r.type === "independent").length,
    };
  }

  private _compare(
    a: { taskId: string; domain: string; successRate: number },
    b: { taskId: string; domain: string; successRate: number }
  ): TaskRelationship | null {
    if (a.domain === b.domain) {
      const sim = 1 - Math.abs(a.successRate - b.successRate);
      return {
        taskA: a.taskId, taskB: b.taskId,
        type: sim > 0.5 ? "similar" : "conflicting",
        strength: sim,
        evidence: `Same domain '${a.domain}' with ${(sim * 100).toFixed(0)}% performance similarity`,
      };
    }

    try {
      const probe = [0.5, 0.5, 0.5, 0.5];
      const shared = this.multiTaskLearner.getSharedRepresentation(probe);
      const overlap = shared.reduce((s, v) => s + Math.abs(v), 0) / shared.length;
      if (overlap > 0.3) {
        return {
          taskA: a.taskId, taskB: b.taskId,
          type: "similar", strength: overlap,
          evidence: `Cross-domain similarity via shared representation (${(overlap * 100).toFixed(0)}%)`,
        };
      }
    } catch { /* skip */ }

    return {
      taskA: a.taskId, taskB: b.taskId,
      type: "independent", strength: 0.1,
      evidence: `Different domains: '${a.domain}' vs '${b.domain}', no significant overlap`,
    };
  }
}
