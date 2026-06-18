// claw-rl v5.8.0 — MultiTaskLearner
// Joint training across tasks with shared representations and task-specific heads.

export interface TaskConfig {
  taskId: string;
  domain: string;
  weight: number;
  samples: number;
  successRate: number;
}

export interface MultiTaskResult {
  totalLoss: number;
  perTaskLoss: Map<string, number>;
  sharedOverlap: number;
  trainingTime: number;
}

export class MultiTaskLearner {
  private tasks: Map<string, TaskConfig> = new Map();
  private sharedWeights: number[][];
  private taskHeads: Map<string, number[][]> = new Map();
  readonly inputDim: number;
  readonly hiddenDim: number;

  constructor(inputDim = 4, hiddenDim = 16) {
    this.inputDim = inputDim;
    this.hiddenDim = hiddenDim;
    this.sharedWeights = Array.from({ length: inputDim }, () =>
      Array.from({ length: hiddenDim }, () => (Math.random() - 0.5) * 0.1));
  }

  registerTask(taskId: string, domain: string, weight = 1.0): void {
    this.tasks.set(taskId, { taskId, domain, weight, samples: 0, successRate: 0 });
    if (!this.taskHeads.has(taskId)) {
      this.taskHeads.set(taskId,
        Array.from({ length: this.hiddenDim }, () => [(Math.random() - 0.5) * 0.1]));
    }
  }

  trainBatch(batch: Map<string, Array<{ input: number[]; output: number }>>): MultiTaskResult {
    const start = Date.now();
    const taskIds = [...batch.keys()].filter((k) => this.tasks.has(k));
    const perTaskLoss = new Map<string, number>();
    let totalLoss = 0;

    for (const taskId of taskIds) {
      const examples = batch.get(taskId)!;
      if (examples.length === 0) continue;

      const hiddenOutputs = examples.map((e) => this._forwardShared(e.input));
      const predictions = hiddenOutputs.map((h) => this._forwardHead(taskId, h));
      const loss = predictions.reduce((s, p, i) => s + (p - examples[i].output) ** 2, 0) / examples.length;
      perTaskLoss.set(taskId, loss);
      totalLoss += loss * (this.tasks.get(taskId)?.weight ?? 1.0);

      this._updateHead(taskId, hiddenOutputs, examples.map((e) => e.output), predictions);

      const t = this.tasks.get(taskId)!;
      t.samples += examples.length;
      const correct = predictions.filter((p, i) => Math.round(p) === examples[i].output).length;
      t.successRate = (t.successRate * (t.samples - examples.length) + (correct / examples.length) * examples.length) / t.samples;

      // Small update to shared weights
      for (let j = 0; j < this.hiddenDim; j++) {
        let grad = 0;
        for (let i = 0; i < examples.length; i++) {
          grad += (predictions[i] - examples[i].output) * (this.taskHeads.get(taskId)![j][0] ?? 0);
        }
        for (let di = 0; di < this.inputDim; di++) {
          this.sharedWeights[di][j] -= 0.001 * grad * examples.reduce((s, e) => s + e.input[di], 0) / examples.length;
        }
      }
    }

    return {
      totalLoss: totalLoss / Math.max(taskIds.length, 1),
      perTaskLoss,
      sharedOverlap: this._computeSharedOverlap(),
      trainingTime: Date.now() - start,
    };
  }

  predict(input: number[], taskId: string): number {
    return this._forwardHead(taskId, this._forwardShared(input));
  }

  getSharedRepresentation(input: number[]): number[] {
    return this._forwardShared(input);
  }

  getTaskIds(): string[] { return [...this.tasks.keys()]; }

  getStats(): {
    taskCount: number; sharedDim: number;
    tasks: Array<{ id: string; domain: string; samples: number; successRate: number }>;
  } {
    return {
      taskCount: this.tasks.size,
      sharedDim: this.hiddenDim,
      tasks: [...this.tasks.entries()].map(([id, cfg]) => ({
        id, domain: cfg.domain, samples: cfg.samples, successRate: cfg.successRate,
      })),
    };
  }

  private _forwardShared(input: number[]): number[] {
    return Array.from({ length: this.hiddenDim }, (_, j) =>
      Math.max(0, input.reduce((s, x, i) => s + x * (this.sharedWeights[i]?.[j] ?? 0), 0)));
  }

  private _forwardHead(taskId: string, hidden: number[]): number {
    const weights = this.taskHeads.get(taskId);
    if (!weights) return 0.5;
    const dot = hidden.reduce((s, h, i) => s + h * (weights[i]?.[0] ?? 0), 0);
    return 1 / (1 + Math.exp(-Math.min(Math.max(dot, -10), 10)));
  }

  private _updateHead(taskId: string, hiddenOutputs: number[][], targets: number[], predictions: number[]): void {
    const head = this.taskHeads.get(taskId);
    if (!head || hiddenOutputs.length === 0) return;
    const lr = 0.01;
    for (let j = 0; j < hiddenOutputs[0].length && j < head.length; j++) {
      let grad = 0;
      for (let i = 0; i < hiddenOutputs.length; i++) grad += (predictions[i] - targets[i]) * (hiddenOutputs[i]?.[j] ?? 0);
      head[j][0] -= lr * grad / hiddenOutputs.length;
    }
  }

  private _computeSharedOverlap(): number {
    const tids = [...this.taskHeads.keys()];
    if (tids.length < 2) return 0;
    let sim = 0, pairs = 0;
    for (let i = 0; i < tids.length; i++) {
      for (let j = i + 1; j < tids.length; j++) {
        const h1 = this.taskHeads.get(tids[i])!, h2 = this.taskHeads.get(tids[j])!;
        let dot = 0, n1 = 0, n2 = 0;
        for (let k = 0; k < Math.min(h1.length, h2.length); k++) {
          dot += h1[k][0] * h2[k][0]; n1 += h1[k][0] ** 2; n2 += h2[k][0] ** 2;
        }
        sim += dot / (Math.sqrt(n1) * Math.sqrt(n2) || 1); pairs++;
      }
    }
    return sim / Math.max(pairs, 1);
  }
}
