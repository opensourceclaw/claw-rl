// Copyright 2026 Peter Cheng — Licensed Apache-2.0

/** claw-rl v5.0.0 — Epsilon-Greedy MAB */

export class EpsilonGreedy {
  arms: Map<string, { successes: number; attempts: number }>;
  epsilon: number;

  constructor(armNames: string[], epsilon = 0.1) {
    this.epsilon = epsilon;
    this.arms = new Map(armNames.map((n) => [n, { successes: 0, attempts: 0 }]));
  }

  select(): string {
    if (Math.random() < this.epsilon) {
      // Explore: random arm
      const keys = [...this.arms.keys()];
      return keys[Math.floor(Math.random() * keys.length)];
    }
    // Exploit: best arm by success rate
    let best = "";
    let bestRate = -1;
    for (const [name, stat] of this.arms) {
      const rate = stat.attempts > 0 ? stat.successes / stat.attempts : 0;
      if (rate > bestRate) { bestRate = rate; best = name; }
    }
    return best || [...this.arms.keys()][0];
  }

  update(armName: string, success: boolean): void {
    const arm = this.arms.get(armName);
    if (!arm) return;
    arm.attempts++;
    if (success) arm.successes++;
  }

  getStats(): Record<string, { success: number; attempts: number; rate: number }> {
    const out: Record<string, { success: number; attempts: number; rate: number }> = {};
    for (const [name, s] of this.arms) {
      out[name] = { success: s.successes, attempts: s.attempts,
                    rate: s.attempts > 0 ? s.successes / s.attempts : 0 };
    }
    return out;
  }
}
