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

describe("resolver branches", () => {
  function makeReport(conflictId: string, aId: string, bId: string): ConflictReport {
    return { conflictId, ruleA: rule(aId, "x"), ruleB: rule(bId, "x"), conflictType: "overlapping_trigger", triggerSimilarity: 0.5, actionOpposition: false, severity: "medium", detectedAt: Date.now() };
  }
  function effect(ruleId: string, successRate: number, adoptionRate: number): RuleEffect {
    return { ruleId, adoptionCount: 10, successCount: Math.round(successRate * 10), failureCount: 10 - Math.round(successRate * 10), adoptionRate, successRate, trend: "stable", lastUsedAt: Date.now() };
  }

  it("keep_b when B score higher", () => {
    const r = new ConflictResolver();
    const s = r.suggest(makeReport("c1", "a", "b"), [effect("a", 0.3, 0.3), effect("b", 0.8, 0.8)]);
    expect(s.suggestedAction).toBe("keep_b");
  });

  it("merge when scores close", () => {
    const r = new ConflictResolver();
    const s = r.suggest(makeReport("c2", "a", "b"), [effect("a", 0.6, 0.6), effect("b", 0.62, 0.6)]);
    expect(s.suggestedAction).toBe("merge");
  });

  it("deprecate_both when both low", () => {
    const r = new ConflictResolver();
    const s = r.suggest(makeReport("c3", "a", "b"), [effect("a", 0.1, 0.1), effect("b", 0.2, 0.2)]);
    expect(s.suggestedAction).toBe("deprecate_both");
  });
});
