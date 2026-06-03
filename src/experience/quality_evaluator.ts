/** claw-rl experience quality evaluator — TS migration */
export interface QualityResult {
  score: number;
  isQuality: boolean;
  dimensions: Record<string, number>;
}

export class QualityEvaluator {
  constructor(private threshold = 0.6) {}

  evaluate(experience: { reward?: number; content?: string }): QualityResult {
    const reward = experience.reward ?? 0;
    const contentLen = (experience.content ?? "").length;
    const relevance = contentLen > 0 ? Math.min(1, contentLen / 100) : 0;
    const score = Math.round((0.5 * reward + 0.5 * relevance) * 1000) / 1000;

    return {
      score,
      isQuality: score >= this.threshold,
      dimensions: { reward, relevance },
    };
  }
}
