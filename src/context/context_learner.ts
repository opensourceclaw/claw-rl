/** claw-rl contextual learning — TS migration */
export interface DecisionContext {
  timestamp: string;
  timeOfDay: string;
  dayOfWeek: string;
  emotion: string;
  situation: string;
  metadata?: Record<string, string>;
}

export interface ContextualPattern {
  id: string;
  context: Partial<DecisionContext>;
  action: string;
  successRate: number;
  sampleCount: number;
  lastSeen: string;
}

export class ContextLearner {
  private patterns: ContextualPattern[] = [];
  private maxPatterns: number;

  constructor(maxPatterns = 100) {
    this.maxPatterns = maxPatterns;
  }

  /** Record a decision with its context and outcome */
  record(context: DecisionContext, action: string, success: boolean): void {
    const pattern = this.findOrCreatePattern(context, action);
    pattern.sampleCount++;
    if (success) {
      pattern.successRate = ((pattern.successRate * (pattern.sampleCount - 1)) + 1) / pattern.sampleCount;
    } else {
      pattern.successRate = (pattern.successRate * (pattern.sampleCount - 1)) / pattern.sampleCount;
    }
    pattern.successRate = Math.round(pattern.successRate * 1000) / 1000;
    pattern.lastSeen = new Date().toISOString();
  }

  /** Find best action for a given context */
  recommend(context: Partial<DecisionContext>): ContextualPattern | null {
    const matches = this.patterns.filter((p) => {
      if (context.timeOfDay && p.context.timeOfDay !== context.timeOfDay) return false;
      if (context.emotion && p.context.emotion !== context.emotion) return false;
      return true;
    });

    if (matches.length === 0) return null;
    return matches.sort((a, b) => b.successRate - a.successRate)[0];
  }

  /** Get all learned patterns */
  all(): ContextualPattern[] { return this.patterns; }

  /** Clear all patterns */
  reset(): void { this.patterns = []; }

  get patternCount(): number { return this.patterns.length; }

  private findOrCreatePattern(ctx: DecisionContext, action: string): ContextualPattern {
    const existing = this.patterns.find(
      (p) => p.action === action && p.context.timeOfDay === ctx.timeOfDay
    );
    if (existing) return existing;

    if (this.patterns.length >= this.maxPatterns) {
      this.patterns.sort((a, b) => a.lastSeen.localeCompare(b.lastSeen));
      this.patterns = this.patterns.slice(-this.maxPatterns);
    }

    const pattern: ContextualPattern = {
      id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      context: { timeOfDay: ctx.timeOfDay, emotion: ctx.emotion },
      action,
      successRate: 0,
      sampleCount: 0,
      lastSeen: new Date().toISOString(),
    };
    this.patterns.push(pattern);
    return pattern;
  }
}
