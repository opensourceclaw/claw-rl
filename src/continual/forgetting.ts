// claw-rl v5.5.0 — ForgettingPreventer
// Anti-catastrophic-forgetting via EWC + memory replay.

export interface ImportanceEstimate {
  taskId: string;
  featureDim: number;
  fisherMatrix: number[];
  importanceScores: number[];
  ewcLambda: number;
}

interface ReplayEntry {
  taskId: string;
  features: number[];
  success: boolean;
  timestamp: number;
}

export class ForgettingPreventer {
  private importances: Map<string, ImportanceEstimate> = new Map();
  private replayBuffer: ReplayEntry[] = [];
  private readonly maxBufferSize: number;
  ewcLambda: number;

  constructor(ewcLambda = 0.5, maxBufferSize = 1000) {
    this.ewcLambda = ewcLambda;
    this.maxBufferSize = maxBufferSize;
  }

  updateImportance(taskId: string, features: number[], success: boolean): void {
    let est = this.importances.get(taskId);
    if (!est) {
      est = {
        taskId,
        featureDim: features.length,
        fisherMatrix: new Array(features.length).fill(0),
        importanceScores: new Array(features.length).fill(0),
        ewcLambda: this.ewcLambda,
      };
      this.importances.set(taskId, est);
    }

    if (features.length !== est.featureDim) return;

    const grad = success ? features : features.map((f) => -f);
    for (let i = 0; i < features.length; i++) {
      est.fisherMatrix[i] += grad[i] * grad[i];
    }

    this.replayBuffer.push({ taskId, features: [...features], success, timestamp: Date.now() });
    while (this.replayBuffer.length > this.maxBufferSize) {
      this.replayBuffer.shift();
    }
  }

  computeFisher(taskId: string): number[] {
    const est = this.importances.get(taskId);
    if (!est || est.featureDim === 0) return [];

    const raw = est.fisherMatrix;
    const total = raw.reduce((a, b) => a + b, 0);
    if (total === 0) {
      return new Array(raw.length).fill(0);
    }

    const normalized = raw.map((v) => v / total);
    est.importanceScores = normalized;
    return normalized;
  }

  getEwcPenalty(newFeatures: number[]): number {
    if (this.importances.size === 0 || newFeatures.length === 0) return 0;

    let totalPenalty = 0;
    for (const [, est] of this.importances) {
      if (est.featureDim !== newFeatures.length) continue;
      for (let i = 0; i < newFeatures.length; i++) {
        totalPenalty += est.ewcLambda * est.importanceScores[i] * newFeatures[i] * newFeatures[i];
      }
    }
    return totalPenalty;
  }

  sampleReplay(n = 10): Array<{ taskId: string; features: number[]; success: boolean }> {
    if (n === 0 || this.replayBuffer.length === 0) return [];

    const pool = [...this.replayBuffer];
    const sampled: ReplayEntry[] = [];
    const count = Math.min(n, pool.length);

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      sampled.push(pool.splice(idx, 1)[0]);
    }

    return sampled.map((e) => ({
      taskId: e.taskId,
      features: [...e.features],
      success: e.success,
    }));
  }

  getStats(): { tasksProtected: number; replayBufferSize: number; ewcLambda: number } {
    return {
      tasksProtected: this.importances.size,
      replayBufferSize: this.replayBuffer.length,
      ewcLambda: this.ewcLambda,
    };
  }
}
