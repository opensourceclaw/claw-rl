/** claw-rl MUSE Estimator — TS migration */
export interface MuseEstimate {
  surprisal: number;
  novelty: number;
  learningPotential: number;
  compositeScore: number;
}

export class MuseEstimator {
  private history: Array<{ value: number; timestamp: number }> = [];

  /** Estimate MUSE metrics for an observation */
  estimate(value: number): MuseEstimate {
    this.history.push({ value, timestamp: Date.now() });
    if (this.history.length > 100) this.history = this.history.slice(-100);

    const mean = this.history.reduce((s, h) => s + h.value, 0) / this.history.length;
    const variance = this.history.reduce((s, h) => s + (h.value - mean) ** 2, 0) / this.history.length;
    const std = Math.sqrt(variance);

    // Surprisal: how unexpected is this value?
    const surprisal = std > 0 ? Math.abs(value - mean) / std : 0;

    // Novelty: inverse of frequency in history
    const similar = this.history.filter((h) => Math.abs(h.value - value) < 0.1 * Math.abs(value) + 0.01);
    const novelty = 1 - Math.min(1, similar.length / this.history.length);

    // Learning potential: high surprisal + reasonable novelty
    const learningPotential = Math.min(1, (surprisal * 0.7 + novelty * 0.3));

    const composite = Math.min(1, (surprisal + novelty + learningPotential) / 3);

    return {
      surprisal: Math.round(surprisal * 100) / 100,
      novelty: Math.round(novelty * 100) / 100,
      learningPotential: Math.round(learningPotential * 100) / 100,
      compositeScore: Math.round(composite * 100) / 100,
    };
  }

  reset(): void { this.history = []; }
}
