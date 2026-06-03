/** claw-rl Learning Loop orchestrator — TS migration */
export interface FeedbackResult {
  action: string;
  reward: number;
  hint?: string;
  priority: "high" | "medium" | "low";
  timestamp: string;
}

export interface LearningStats {
  totalProcessed: number;
  positiveRewards: number;
  negativeRewards: number;
  hintsExtracted: number;
  lastProcessedAt: string;
}

export class LearningLoop {
  private results: FeedbackResult[] = [];
  private stats: LearningStats = {
    totalProcessed: 0, positiveRewards: 0, negativeRewards: 0,
    hintsExtracted: 0, lastProcessedAt: "",
  };

  /** Process user feedback and extract learning signals */
  processFeedback(feedback: string, action: string): FeedbackResult {
    const lower = feedback.toLowerCase();
    let reward = 0;
    let hint: string | undefined;

    // Binary reward judgment
    if (lower.includes("correct") || lower.includes("good") || lower.includes("thanks") || lower.includes("perfect")) {
      reward = 1;
    } else if (lower.includes("incorrect") || lower.includes("wrong") || lower.includes("bad") || lower.includes("error")) {
      reward = -1;
    }

    // Hint extraction
    if (lower.includes("should") || lower.includes("instead") || lower.includes("try")) {
      hint = feedback.slice(0, 200);
      this.stats.hintsExtracted++;
    }

    // Priority
    let priority: FeedbackResult["priority"] = "medium";
    if (reward === -1) priority = "high";
    if (reward === 1 && hint) priority = "low";

    const result: FeedbackResult = {
      action, reward, hint, priority,
      timestamp: new Date().toISOString(),
    };

    this.results.push(result);
    this.stats.totalProcessed++;
    if (reward > 0) this.stats.positiveRewards++;
    if (reward < 0) this.stats.negativeRewards++;
    this.stats.lastProcessedAt = result.timestamp;

    return result;
  }

  /** Get recent results */
  recent(limit = 20): FeedbackResult[] {
    return this.results.slice(-limit);
  }

  getStats(): LearningStats { return { ...this.stats }; }

  reset(): void {
    this.results = [];
    this.stats = { totalProcessed: 0, positiveRewards: 0, negativeRewards: 0, hintsExtracted: 0, lastProcessedAt: "" };
  }
}
