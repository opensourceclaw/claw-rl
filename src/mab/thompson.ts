// Copyright 2026 Peter Cheng — Licensed Apache-2.0

/** claw-rl v5.0.0 — Thompson Sampling MAB (pure TS, no deps) */

export class ThompsonArm {
  name: string;
  alpha: number; // successes + 1
  beta: number;  // failures + 1

  constructor(name: string, successes = 0, failures = 0) {
    this.name = name; this.alpha = successes + 1; this.beta = failures + 1;
  }

  /** Draw a sample from Beta(alpha, beta) using gamma approximation. */
  getSample(): number {
    // Marsaglia-Tsang method for gamma sampling
    const g1 = this._gamma(this.alpha);
    const g2 = this._gamma(this.beta);
    return g1 / (g1 + g2);
  }

  update(success: boolean): void {
    if (success) this.alpha++; else this.beta++;
  }

  get successRate(): number {
    const total = this.alpha + this.beta - 2;
    return total > 0 ? (this.alpha - 1) / total : 0;
  }

  private _gamma(shape: number): number {
    // Marsaglia-Tsang simple gamma sampler for shape >= 1
    if (shape < 1) shape = 1;
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    let x: number, v: number;
    do {
      x = this._randn();
      v = (1 + c * x) ** 3;
    } while (v <= 0);
    let u = Math.random();
    // Accept/reject
    if (u < 1 - 0.0331 * x ** 4) return d * v;
    if (Math.log(u) < 0.5 * x ** 2 + d * (1 - v + Math.log(v))) return d * v;
    return this._gamma(shape); // retry
  }

  private _randn(): number {
    // Box-Muller
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
}

export class ThompsonSampling {
  arms: ThompsonArm[];

  constructor(armNames: string[]) {
    this.arms = armNames.map((n) => new ThompsonArm(n));
  }

  /** Select the arm with highest sampled value. */
  select(): string {
    let best = this.arms[0];
    let bestV = -1;
    for (const arm of this.arms) {
      const v = arm.getSample();
      if (v > bestV) { bestV = v; best = arm; }
    }
    return best.name;
  }

  update(armName: string, success: boolean): void {
    const arm = this.arms.find((a) => a.name === armName);
    if (arm) arm.update(success);
  }

  getStats(): Record<string, { success: number; total: number; rate: number }> {
    const out: Record<string, { success: number; total: number; rate: number }> = {};
    for (const a of this.arms) {
      const s = a.alpha - 1, t = a.alpha + a.beta - 2;
      out[a.name] = { success: s, total: t, rate: t > 0 ? s / t : 0 };
    }
    return out;
  }
}
