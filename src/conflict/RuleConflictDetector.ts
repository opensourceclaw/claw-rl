import type { LearnedRule } from "../types.js";

export interface ConflictReport {
  conflictId: string;
  ruleA: LearnedRule;
  ruleB: LearnedRule;
  conflictType: "same_trigger_opposite_action" | "overlapping_trigger" | "mutually_exclusive";
  triggerSimilarity: number;
  actionOpposition: boolean;
  severity: "low" | "medium" | "high";
  detectedAt: number;
}

export class RuleConflictDetector {
  detect(rules: LearnedRule[]): ConflictReport[] {
    const conflicts: ConflictReport[] = [];
    for (let i = 0; i < rules.length; i++) {
      for (let j = i + 1; j < rules.length; j++) {
        const report = this.compareRulePair(rules[i], rules[j]);
        if (report) conflicts.push(report);
      }
    }
    return conflicts;
  }

  compareRulePair(a: LearnedRule, b: LearnedRule): ConflictReport | null {
    const sim = this.triggerSimilarity(a.content, b.content);
    if (sim < 0.3) return null;

    const opposite = this.hasOppositeAction(a.content, b.content);
    let conflictType: ConflictReport["conflictType"];
    if (opposite) conflictType = "same_trigger_opposite_action";
    else if (sim > 0.7) conflictType = "overlapping_trigger";
    else conflictType = "mutually_exclusive";

    const severity = sim > 0.7 && opposite ? "high" : sim > 0.5 ? "medium" : "low";

    return { conflictId: `conflict-${a.ruleId}-${b.ruleId}`, ruleA: a, ruleB: b, conflictType, triggerSimilarity: Math.round(sim * 1000) / 1000, actionOpposition: opposite, severity, detectedAt: Date.now() };
  }

  private triggerSimilarity(a: string, b: string): number {
    const wordsA = new Set(a.toLowerCase().split(/\s+/));
    const wordsB = new Set(b.toLowerCase().split(/\s+/));
    const intersection = [...wordsA].filter(w => wordsB.has(w)).length;
    const union = new Set([...wordsA, ...wordsB]).size;
    return union > 0 ? intersection / union : 0;
  }

  private hasOppositeAction(a: string, b: string): boolean {
    const opposites = [["increase", "decrease"], ["enable", "disable"], ["add", "remove"], ["allow", "block"]];
    for (const [pos, neg] of opposites) {
      if (a.toLowerCase().includes(pos) && b.toLowerCase().includes(neg)) return true;
      if (a.toLowerCase().includes(neg) && b.toLowerCase().includes(pos)) return true;
    }
    return false;
  }
}
