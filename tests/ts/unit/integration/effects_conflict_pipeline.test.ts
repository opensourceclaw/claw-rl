import { describe, it, expect } from "vitest";
import { LearningEffectsTracker } from "../../../../src/effects/LearningEffectsTracker";
import { RuleConflictDetector } from "../../../../src/conflict/RuleConflictDetector";
import { ConflictResolver } from "../../../../src/conflict/ConflictResolver";
import type { LearnedRule } from "../../../../src/types";

describe("Effects -> Conflict -> Resolve Pipeline", () => {
  it("end-to-end flow", () => {
    const tracker = new LearningEffectsTracker();
    tracker.recordEvaluation("r1", true, true);
    tracker.recordEvaluation("r1", true, true);
    tracker.recordEvaluation("r2", true, false);

    const rules: LearnedRule[] = [
      { ruleId: "r1", content: "increase speed on load", confidence: 0.9, source: "rl", createdAt: Date.now(), hits: 10 },
      { ruleId: "r2", content: "decrease speed on load", confidence: 0.8, source: "rl", createdAt: Date.now(), hits: 5 },
    ];

    const detector = new RuleConflictDetector();
    const conflicts = detector.detect(rules);
    expect(conflicts.length).toBeGreaterThan(0);

    const resolver = new ConflictResolver();
    const effects = tracker.getAllEffects();
    const suggestion = resolver.suggest(conflicts[0], effects);
    expect(["keep_a", "keep_b", "merge", "deprecate_both"]).toContain(suggestion.suggestedAction);
  });
});

describe("multi-conflict", () => {
  it("resolves multiple conflicts with effects", () => {
    const tracker = new LearningEffectsTracker();
    tracker.recordEvaluation("r1", true, true);
    tracker.recordEvaluation("r2", true, false);
    tracker.recordEvaluation("r3", true, true);

    const rules: LearnedRule[] = [
      { ruleId: "r1", content: "increase speed on load", confidence: 0.9, source: "rl", createdAt: Date.now(), hits: 10 },
      { ruleId: "r2", content: "decrease speed on load", confidence: 0.8, source: "rl", createdAt: Date.now(), hits: 5 },
      { ruleId: "r3", content: "allow concurrent access", confidence: 0.7, source: "rl", createdAt: Date.now(), hits: 3 },
      { ruleId: "r4", content: "block concurrent access", confidence: 0.6, source: "rl", createdAt: Date.now(), hits: 2 },
    ];

    const conflicts = new RuleConflictDetector().detect(rules);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);

    const resolver = new ConflictResolver();
    for (const c of conflicts) {
      const s = resolver.suggest(c, tracker.getAllEffects());
      expect(["keep_a","keep_b","merge","deprecate_both"]).toContain(s.suggestedAction);
    }
  });
});
