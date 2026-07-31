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

  // ── v6.0.0 Phase 1.1 Methods ──────────────────────────────────

  private ruleStore: Array<{ priority: string; content: string; source: string }> = [];

  /** Queue feedback for background learning processing. */
  async queueFeedback(feedback: string, signal: string, action: string): Promise<void> {
    this.processFeedback(feedback, action);
  }

  /** Get learned rules, optionally filtered by context. */
  async getRules(topK: number = 10, context?: string): Promise<Array<{ priority: string; content: string; source: string }>> {
    let rules = this.ruleStore;
    if (context) {
      const ctx = context.toLowerCase();
      rules = rules.filter(r => r.content.toLowerCase().includes(ctx));
    }
    return rules.slice(0, topK);
  }

  /** Background learning processing loop. */
  async processLearning(): Promise<void> {
    // Extract rules from recent feedback patterns
    const recent = this.recent(50);
    for (const r of recent) {
      if (r.hint && !this.ruleStore.some(existing => existing.content === r.hint)) {
        this.ruleStore.push({
          priority: r.priority,
          content: r.hint,
          source: r.action,
        });
      }
    }
    // Keep most recent 200 rules
    if (this.ruleStore.length > 200) {
      this.ruleStore = this.ruleStore.slice(-200);
    }
  }
}
