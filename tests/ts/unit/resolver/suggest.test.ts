import { describe, it, expect } from "vitest";
import { ConflictResolver } from "../../../../src/conflict/ConflictResolver";
import type { ConflictReport } from "../../../../src/conflict/RuleConflictDetector";
import type { RuleEffect } from "../../../../src/effects/LearningEffectsTracker";
import type { LearnedRule } from "../../../../src/types";

function rule(id: string, content: string): LearnedRule {
  return { ruleId: id, content, confidence: 0.8, source: "test", createdAt: Date.now(), hits: 5 };
}

describe("ConflictResolver", () => {
  it("keeps higher scored rule", () => {
    const r = new ConflictResolver();
    const report: ConflictReport = { conflictId: "c1", ruleA: rule("a", "x"), ruleB: rule("b", "x"), conflictType: "overlapping_trigger", triggerSimilarity: 0.8, actionOpposition: false, severity: "medium", detectedAt: Date.now() };
    const effects: RuleEffect[] = [{ ruleId: "a", adoptionCount: 10, successCount: 8, failureCount: 2, adoptionRate: 0.8, successRate: 0.8, trend: "improving", lastUsedAt: Date.now() }, { ruleId: "b", adoptionCount: 5, successCount: 1, failureCount: 4, adoptionRate: 0.5, successRate: 0.2, trend: "declining", lastUsedAt: Date.now() }];
    const s = r.suggest(report, effects);
    expect(s.suggestedAction).toBe("keep_a");
  });
});
