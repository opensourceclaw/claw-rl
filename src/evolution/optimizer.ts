// claw-rl v5.7.0 — StrategyOptimizer (evolution)
export interface StrategyConfig {
  explorationRate: number;
  learningRate: number;
  ewcLambda: number;
}

export interface OptimizationResult {
  before: StrategyConfig;
  after: StrategyConfig;
  reason: string;
}

export class StrategyOptimizer {
  private config: StrategyConfig;
  private history: number[] = [];

  constructor(cfg?: Partial<StrategyConfig>) {
    this.config = {
      explorationRate: cfg?.explorationRate ?? 0.3,
      learningRate: cfg?.learningRate ?? 0.01,
      ewcLambda: cfg?.ewcLambda ?? 1.0,
    };
  }

  getConfig(): StrategyConfig { return { ...this.config }; }
  getHistory(): number[] { return [...this.history]; }

  recordPerformance(successRate: number): void {
    this.history.push(successRate);
  }

  optimize(): OptimizationResult | null {
    if (this.history.length < 2) return null;
    const avg = this.history.slice(-5).reduce((s, v) => s + v, 0) / Math.min(5, this.history.length);
    if (avg > 0.7) return null;

    const before = { ...this.config };
    if (avg < 0.5) {
      this.config.explorationRate = Math.min(1, this.config.explorationRate + 0.05);
      this.config.ewcLambda = Math.min(5, this.config.ewcLambda + 0.1);
    } else {
      this.config.explorationRate = Math.max(0.05, this.config.explorationRate - 0.05);
    }
    return { before, after: { ...this.config }, reason: avg < 0.5 ? "Low success, increase exploration" : "Moderate success, decrease exploration" };
  }

  reset(): void {
    this.config = { explorationRate: 0.3, learningRate: 0.01, ewcLambda: 1.0 };
    this.history = [];
  }
}
