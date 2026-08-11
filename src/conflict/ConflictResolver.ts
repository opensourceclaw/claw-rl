import type { ConflictReport } from "./RuleConflictDetector.js";
import type { RuleEffect } from "../effects/LearningEffectsTracker.js";

export interface ResolutionSuggestion {
  conflictId: string;
  suggestedAction: "keep_a" | "keep_b" | "merge" | "deprecate_both";
  reasoning: string;
  score: number;
}

export class ConflictResolver {
  private overrides = new Map<string, ResolutionSuggestion>();

  suggest(report: ConflictReport, effects: RuleEffect[]): ResolutionSuggestion {
    const effA = effects.find(e => e.ruleId === report.ruleA.ruleId);
    const effB = effects.find(e => e.ruleId === report.ruleB.ruleId);
    const scoreA = effA ? (effA.successRate * 0.6 + effA.adoptionRate * 0.4) : 0;
    const scoreB = effB ? (effB.successRate * 0.6 + effB.adoptionRate * 0.4) : 0;

    let action: ResolutionSuggestion["suggestedAction"];
    let reasoning: string;
    if (Math.abs(scoreA - scoreB) < 0.1) {
      action = "merge"; reasoning = "Scores similar, merge both rules";
    } else if (scoreA > scoreB) {
      action = "keep_a"; reasoning = `Rule A has higher score (${scoreA.toFixed(2)} vs ${scoreB.toFixed(2)})`;
    } else {
      action = "keep_b"; reasoning = `Rule B has higher score (${scoreB.toFixed(2)} vs ${scoreA.toFixed(2)})`;
    }
    if (Math.max(scoreA, scoreB) < 0.3) {
      action = "deprecate_both"; reasoning = "Both rules have low scores";
    }
    return { conflictId: report.conflictId, suggestedAction: action, reasoning, score: Math.max(scoreA, scoreB) };
  }

  applyOverride(conflictId: string, decision: ResolutionSuggestion): void {
    this.overrides.set(conflictId, decision);
  }

  getOverride(conflictId: string): ResolutionSuggestion | undefined {
    return this.overrides.get(conflictId);
  }
}
