import { describe, it, expect } from "vitest";
import { RuleConflictDetector } from "../../../../src/conflict/RuleConflictDetector";
import type { LearnedRule } from "../../../../src/types";

function r(id: string, c: string): LearnedRule { return { ruleId: id, content: c, confidence: 0.8, source: "test", createdAt: Date.now(), hits: 5 }; }

describe("triggerSimilarity", () => {
  it("identical -> high similarity", () => {
    const d = new RuleConflictDetector();
    const c = d.compareRulePair(r("a", "increase speed on load"), r("b", "increase speed on load"));
    expect(c!.triggerSimilarity).toBeGreaterThan(0.8);
  });
  it("completely different -> low", () => {
    const d = new RuleConflictDetector();
    const c = d.compareRulePair(r("a", "foo bar baz"), r("b", "x y z w"));
    expect(c).toBeNull();
  });
  it("case insensitive", () => {
    const d = new RuleConflictDetector();
    const c = d.compareRulePair(r("a", "INCREASE SPEED"), r("b", "increase speed"));
    expect(c!.triggerSimilarity).toBeGreaterThan(0.8);
  });
});
