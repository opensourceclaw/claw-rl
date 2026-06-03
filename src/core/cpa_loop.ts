/** claw-rl CPA Loop — TS migration */
export interface CPAMetrics {
  contextCoherence: number;
  patternAlignment: number;
  adaptiveScore: number;
  timestamp: string;
}

export class CPALoop {
  private history: CPAMetrics[] = [];
  private maxHistory = 100;

  /** Run a CPA cycle: Context → Pattern → Adaptive */
  cycle(context: { coherence: number; patterns: string[] }): CPAMetrics {
    const contextCoherence = context.coherence;
    const patternAlignment = context.patterns.length > 0 ? 0.5 + context.patterns.length * 0.1 : 0.3;
    const adaptiveScore = (contextCoherence + patternAlignment) / 2;

    const metrics: CPAMetrics = {
      contextCoherence: Math.round(contextCoherence * 100) / 100,
      patternAlignment: Math.round(patternAlignment * 100) / 100,
      adaptiveScore: Math.round(adaptiveScore * 100) / 100,
      timestamp: new Date().toISOString(),
    };

    this.history.push(metrics);
    if (this.history.length > this.maxHistory) {
      this.history = this.history.slice(-this.maxHistory);
    }

    return metrics;
  }

  /** Get average adaptive score over recent cycles */
  recentAverage(window = 10): number {
    const recent = this.history.slice(-window);
    if (recent.length === 0) return 0;
    return Math.round(
      (recent.reduce((s, m) => s + m.adaptiveScore, 0) / recent.length) * 100
    ) / 100;
  }

  get cycleCount(): number { return this.history.length; }

  reset(): void { this.history = []; }
}
