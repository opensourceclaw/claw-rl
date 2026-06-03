/** claw-rl A/B Testing — TS migration */
export interface ABVariant {
  id: string;
  name: string;
  config: Record<string, unknown>;
  trials: number;
  successes: number;
  /** Thompson sampling beta distribution parameters */
  alpha: number;
  beta: number;
}

export class ABTesting {
  private variants = new Map<string, ABVariant>();

  /** Register a variant */
  register(name: string, config: Record<string, unknown> = {}): ABVariant {
    const variant: ABVariant = {
      id: `ab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name, config, trials: 0, successes: 0, alpha: 1, beta: 1,
    };
    this.variants.set(variant.id, variant);
    return variant;
  }

  /** Record a trial outcome */
  record(variantId: string, success: boolean): void {
    const v = this.variants.get(variantId);
    if (!v) return;
    v.trials++;
    if (success) {
      v.successes++;
      v.alpha++;
    } else {
      v.beta++;
    }
  }

  /** Select best variant using Thompson sampling */
  select(): ABVariant | null {
    if (this.variants.size === 0) return null;

    let best: ABVariant | null = null;
    let bestSample = -1;

    for (const [, v] of this.variants) {
      // Thompson sampling: sample from Beta(alpha, beta)
      const sample = this.sampleBeta(v.alpha, v.beta);
      if (sample > bestSample) {
        bestSample = sample;
        best = v;
      }
    }

    return best;
  }

  /** Get all variants with success rates */
  stats(): Array<{ name: string; trials: number; successRate: number }> {
    return [...this.variants.values()].map((v) => ({
      name: v.name,
      trials: v.trials,
      successRate: v.trials > 0 ? Math.round((v.successes / v.trials) * 100) / 100 : 0,
    }));
  }

  /** Simple Beta distribution sampler (Marsaglia's method) */
  private sampleBeta(alpha: number, beta: number): number {
    const x = this.gammaSample(alpha);
    const y = this.gammaSample(beta);
    return x / (x + y);
  }

  private gammaSample(shape: number): number {
    // Marsaglia-Tsang method for shape >= 1
    if (shape < 1) return this.gammaSample(shape + 1) * Math.pow(Math.random(), 1 / shape);
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x: number;
      do {
        x = this.normalRandom();
      } while (x <= -1 / c);
      const v = Math.pow(1 + c * x, 3);
      const u = Math.random();
      if (u < 1 - 0.0331 * Math.pow(x, 4) || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) {
        return d * v;
      }
    }
  }

  private normalRandom(): number {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  reset(): void { this.variants.clear(); }

  get variantCount(): number { return this.variants.size; }
}
