// Copyright 2026 Peter Cheng — Licensed Apache-2.0

/** claw-rl v5.0.0 — Rule Engine (binary RL + OPD hint extraction) */

import type { LearnedRule, RLFeedback, StrategySuggestion } from "../types";

export class RuleEngine {
  private rules: Map<string, LearnedRule> = new Map();
  private _totalFeedback = 0;
  private _successCount = 0;

  /** Collect feedback and try to learn rules. */
  collectFeedback(feedback: RLFeedback): void {
    this._totalFeedback++;
    if (feedback.success) this._successCount++;

    // Binary RL: if pattern repeats with success, create rule
    const key = this._taskKey(feedback.task);
    if (feedback.success) {
      const existing = this.rules.get(key);
      if (existing) {
        existing.hits++;
        existing.confidence = Math.min(1, existing.confidence + 0.05);
        existing.lastUsed = Date.now();
      } else {
        this.rules.set(key, {
          ruleId: `rule_${Date.now().toString(36)}`,
          content: `Pattern: ${feedback.task.slice(0, 80)} → ${feedback.tool || "auto"}`,
          confidence: 0.3,
          source: "binary_rl",
          createdAt: Date.now(),
          hits: 1,
        });
      }
    }
  }

  /** Get learned rules sorted by relevance + confidence. */
  getLearnedRules(topK = 10, context?: Record<string, unknown>): LearnedRule[] {
    return [...this.rules.values()]
      .sort((a, b) => b.confidence * b.hits - a.confidence * a.hits)
      .slice(0, topK);
  }

  /** Suggest the best strategy based on learned rules. */
  suggest(task: string): StrategySuggestion {
    const key = this._taskKey(task);
    const rule = this.rules.get(key);
    if (rule && rule.confidence > 0.5) {
      return {
        recommendedTool: rule.content,
        confidence: rule.confidence,
        reasoning: `Rule ${rule.ruleId}: ${rule.hits} successful uses`,
        alternatives: [],
      };
    }
    return {
      recommendedTool: "auto-detect",
      confidence: 0.5,
      reasoning: "No strong pattern learned yet",
      alternatives: ["claude-code", "picode"],
    };
  }

  get state() {
    return {
      totalFeedback: this._totalFeedback,
      successRate: this._totalFeedback > 0
        ? this._successCount / this._totalFeedback : 0,
      learnedRules: this.rules.size,
      lastLearnAt: Date.now(),
    };
  }

  private _taskKey(task: string): string {
    return task.slice(0, 40).toLowerCase().replace(/[^a-z0-9]/g, "_");
  }
}
