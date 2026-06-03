/** claw-rl Evaluation — TS migration */
export interface EvaluationResult {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  totalSamples: number;
}

export class Evaluator {
  private truePositives = 0;
  private falsePositives = 0;
  private trueNegatives = 0;
  private falseNegatives = 0;

  /** Record a prediction outcome */
  record(predicted: boolean, actual: boolean): void {
    if (predicted && actual) this.truePositives++;
    else if (predicted && !actual) this.falsePositives++;
    else if (!predicted && actual) this.falseNegatives++;
    else this.trueNegatives++;
  }

  /** Compute evaluation metrics */
  evaluate(): EvaluationResult {
    const total = this.truePositives + this.falsePositives + this.trueNegatives + this.falseNegatives;
    const accuracy = total > 0 ? (this.truePositives + this.trueNegatives) / total : 0;
    const precision = (this.truePositives + this.falsePositives) > 0
      ? this.truePositives / (this.truePositives + this.falsePositives) : 0;
    const recall = (this.truePositives + this.falseNegatives) > 0
      ? this.truePositives / (this.truePositives + this.falseNegatives) : 0;
    const f1 = (precision + recall) > 0
      ? 2 * precision * recall / (precision + recall) : 0;

    return {
      accuracy: Math.round(accuracy * 1000) / 1000,
      precision: Math.round(precision * 1000) / 1000,
      recall: Math.round(recall * 1000) / 1000,
      f1Score: Math.round(f1 * 1000) / 1000,
      totalSamples: total,
    };
  }

  reset(): void {
    this.truePositives = 0; this.falsePositives = 0;
    this.trueNegatives = 0; this.falseNegatives = 0;
  }
}

/** claw-rl Distributed Learning Sync — TS migration */
export interface SyncState {
  nodeId: string;
  lastSync: string;
  gradientsExchanged: number;
  modelsUpdated: number;
}

export class DistributedSync {
  private nodes = new Map<string, SyncState>();

  register(nodeId: string): SyncState {
    const state: SyncState = {
      nodeId, lastSync: new Date().toISOString(),
      gradientsExchanged: 0, modelsUpdated: 0,
    };
    this.nodes.set(nodeId, state);
    return state;
  }

  sync(fromNode: string, toNode: string): { gradients: number } {
    const from = this.nodes.get(fromNode);
    if (from) from.gradientsExchanged++;
    const to = this.nodes.get(toNode);
    if (to) to.modelsUpdated++;
    return { gradients: 1 };
  }

  getNode(nodeId: string): SyncState | undefined { return this.nodes.get(nodeId); }

  get nodeCount(): number { return this.nodes.size; }
}
