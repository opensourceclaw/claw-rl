// claw-rl v5.7.0 — StrategyOptimizer
// Optimizes key decision-making parameters using performance history.

export interface StrategyConfig {
  explorationRate: number;
  learningRate: number;
  ewcLambda: number;
  batchSize: number;
  adaptationSteps: number;
  metaTrainSteps: number;
}

export interface OptimizationResult {
  before: StrategyConfig;
  after: StrategyConfig;
  improvements: string[];
  expectedGain: number;
}

export class StrategyOptimizer {
  private config: StrategyConfig;
  private history: Array<{ config: StrategyConfig; successRate: number }> = [];

  constructor(initialConfig?: Partial<StrategyConfig>) {
    this.config = {
      explorationRate: 0.3,
      learningRate: 0.01,
      ewcLambda: 0.5,
      batchSize: 3,
      adaptationSteps: 5,
      metaTrainSteps: 10,
      ...initialConfig,
    };
  }

  getConfig(): StrategyConfig {
    return { ...this.config };
  }

  recordPerformance(successRate: number): void {
    this.history.push({ config: { ...this.config }, successRate });
  }

  optimize(): OptimizationResult | null {
    if (this.history.length < 2) return null;

    const recent = this.history.slice(-5);
    const avgSuccess = recent.reduce((s, r) => s + r.successRate, 0) / recent.length;

    if (avgSuccess >= 0.7) return null;

    const before = { ...this.config };
    const improvements: string[] = [];

    if (avgSuccess < 0.4 && this.config.explorationRate < 0.6) {
      this.config.explorationRate = Math.min(0.6, Math.round((this.config.explorationRate + 0.1) * 100) / 100);
      improvements.push(`Increased exploration: ${before.explorationRate} → ${this.config.explorationRate}`);
    } else if (avgSuccess > 0.6 && this.config.explorationRate > 0.2) {
      this.config.explorationRate = Math.max(0.1, Math.round((this.config.explorationRate - 0.05) * 100) / 100);
      improvements.push(`Decreased exploration: ${before.explorationRate} → ${this.config.explorationRate}`);
    }

    if (this.history.length >= 3) {
      const prev = this.history[this.history.length - 2].successRate;
      const curr = this.history[this.history.length - 1].successRate;
      if (curr < prev && this.config.learningRate > 0.001) {
        this.config.learningRate = Math.round(this.config.learningRate * 0.5 * 10000) / 10000;
        improvements.push(`Halved learning rate: ${before.learningRate} → ${this.config.learningRate}`);
      }
    }

    if (avgSuccess < 0.5 && this.config.ewcLambda < 1.0) {
      this.config.ewcLambda = Math.min(1.0, Math.round((this.config.ewcLambda + 0.2) * 100) / 100);
      improvements.push(`Strengthened EWC: ${before.ewcLambda} → ${this.config.ewcLambda}`);
    }

    if (avgSuccess < 0.3 && this.config.metaTrainSteps < 20) {
      this.config.metaTrainSteps += 5;
      improvements.push(`Increased meta-train steps: ${before.metaTrainSteps} → ${this.config.metaTrainSteps}`);
    }

    return {
      before,
      after: { ...this.config },
      improvements,
      expectedGain: improvements.length > 0 ? 0.05 : 0,
    };
  }

  reset(): void {
    this.config = {
      explorationRate: 0.3, learningRate: 0.01, ewcLambda: 0.5,
      batchSize: 3, adaptationSteps: 5, metaTrainSteps: 10,
    };
    this.history = [];
  }

  getHistory(): Array<{ config: StrategyConfig; successRate: number }> {
    return [...this.history];
  }
}
