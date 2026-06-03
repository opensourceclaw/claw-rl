/** claw-rl Online Learning — TS migration */
export interface OnlineSample {
  features: number[];
  label: number;
  weight: number;
}

export class OnlineLearner {
  private weights: number[];
  private learningRate: number;
  private regularization: number;
  private samples = 0;

  constructor(dimensions: number, learningRate = 0.01, regularization = 0.001) {
    this.weights = new Array(dimensions).fill(0);
    this.learningRate = learningRate;
    this.regularization = regularization;
  }

  /** Online SGD update */
  update(sample: OnlineSample): number {
    if (sample.features.length !== this.weights.length) {
      throw new Error(`Feature dimension mismatch: ${sample.features.length} vs ${this.weights.length}`);
    }

    // Predict
    const prediction = this.predictRaw(sample.features);
    const error = sample.label - prediction;

    // SGD update with L2 regularization
    for (let i = 0; i < this.weights.length; i++) {
      const grad = -2 * error * sample.features[i] + 2 * this.regularization * this.weights[i];
      this.weights[i] -= this.learningRate * grad * sample.weight;
    }

    this.samples++;
    return error;
  }

  /** Predict raw score */
  predictRaw(features: number[]): number {
    let sum = 0;
    for (let i = 0; i < this.weights.length; i++) {
      sum += this.weights[i] * features[i];
    }
    return sum;
  }

  /** Predict binary class */
  predict(features: number[]): number {
    return this.predictRaw(features) >= 0 ? 1 : 0;
  }

  get weightVector(): number[] { return [...this.weights]; }
  get sampleCount(): number { return this.samples; }
}

/** claw-rl Strategy Selector — TS migration */
export interface Strategy {
  name: string;
  weight: number;
  usage: number;
  successRate: number;
}

export class StrategySelector {
  private strategies = new Map<string, Strategy>();

  register(name: string): Strategy {
    const s: Strategy = { name, weight: 1, usage: 0, successRate: 0 };
    this.strategies.set(name, s);
    return s;
  }

  /** Record strategy outcome */
  record(name: string, success: boolean): void {
    const s = this.strategies.get(name);
    if (!s) return;
    s.usage++;
    s.successRate = Math.round(
      ((s.successRate * (s.usage - 1)) + (success ? 1 : 0)) / s.usage * 100
    ) / 100;
    s.weight = Math.max(0.1, s.successRate * 2);
  }

  /** Select best strategy by weighted random */
  select(): string | null {
    if (this.strategies.size === 0) return null;
    const arr = [...this.strategies.values()];
    const totalW = arr.reduce((s, st) => s + st.weight, 0);
    let r = Math.random() * totalW;
    for (const st of arr) {
      r -= st.weight;
      if (r <= 0) return st.name;
    }
    return arr[arr.length - 1].name;
  }
}
