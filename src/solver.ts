/** claw-rl Solver — TS migration */
export interface SolverResult {
  action: string;
  confidence: number;
  reasoning: string;
  alternatives: string[];
}

export class Solver {
  private strategies = new Map<string, (input: string) => SolverResult>();

  /** Register a solving strategy */
  register(name: string, strategy: (input: string) => SolverResult): void {
    this.strategies.set(name, strategy);
  }

  /** Solve using the best available strategy */
  solve(input: string, preferredStrategy?: string): SolverResult {
    if (preferredStrategy && this.strategies.has(preferredStrategy)) {
      return this.strategies.get(preferredStrategy)!(input);
    }

    // Try all strategies, pick highest confidence
    let best: SolverResult | null = null;
    for (const [, strategy] of this.strategies) {
      const result = strategy(input);
      if (!best || result.confidence > best.confidence) {
        best = result;
      }
    }

    if (best) return best;

    // Default fallback
    return {
      action: `Processed: ${input.slice(0, 50)}`,
      confidence: 0.5,
      reasoning: "Fallback solver",
      alternatives: [],
    };
  }

  get strategyCount(): number { return this.strategies.size; }
}
