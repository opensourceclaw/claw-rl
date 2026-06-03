/** claw-rl LLM-based PRM Judge — TS migration */
export interface PRMJudgement {
  reward: number;
  reason: string;
  confidence: number;
}

/** Rule-based fallback when LLM is unavailable */
const POSITIVE_PATTERNS = [
  "thanks", "great", "awesome", "perfect", "works", "good", "excellent",
  "thank you", "well done", "nice", "love it", "solved",
];

const NEGATIVE_PATTERNS = [
  "error", "failed", "wrong", "bad", "broken", "doesn't work", "not working",
  "issue", "problem", "bug", "incorrect", "missing",
];

export class LLMPRMJudge {
  private cache = new Map<string, PRMJudgement>();

  /** Judge user satisfaction from action + response */
  judge(action: string, response: string): PRMJudgement {
    const key = this.cacheKey(action, response);
    const cached = this.cache.get(key);
    if (cached) return cached;

    // Rule-based fallback
    const result = this.ruleBased(action, response);
    this.cache.set(key, result);
    return result;
  }

  private ruleBased(action: string, response: string): PRMJudgement {
    const lower = response.toLowerCase();
    let reward = 0;
    let reason = "";

    // Check positive signals
    const posMatches = POSITIVE_PATTERNS.filter((p) => lower.includes(p));
    // Check negative signals
    const negMatches = NEGATIVE_PATTERNS.filter((n) => lower.includes(n));

    if (posMatches.length > negMatches.length) {
      reward = 1;
      reason = posMatches.length > 0
        ? `User expressed: ${posMatches.slice(0, 3).join(", ")}`
        : "Positive response";
    } else if (negMatches.length > posMatches.length) {
      reward = -1;
      reason = `Issues detected: ${negMatches.slice(0, 3).join(", ")}`;
    } else {
      reward = 0;
      reason = "Neutral response";
    }

    return { reward, reason, confidence: 0.7 };
  }

  private cacheKey(action: string, response: string): string {
    return `${action.slice(0, 50)}|${response.slice(0, 100)}`;
  }

  /** Clear response cache */
  clearCache(): void { this.cache.clear(); }

  get cacheSize(): number { return this.cache.size; }
}
