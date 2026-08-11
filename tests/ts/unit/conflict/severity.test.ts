import { describe, it, expect } from "vitest";
import { RuleConflictDetector } from "../../../../src/conflict/RuleConflictDetector";
import type { LearnedRule } from "../../../../src/types";

function r(id: string, c: string): LearnedRule { return { ruleId: id, content: c, confidence: 0.8, source: "test", createdAt: Date.now(), hits: 5 }; }

describe("severity", () => {
  it("high sim + opposite produces valid severity", () => {
    const d = new RuleConflictDetector();
    const c = d.compareRulePair(r("a", "increase speed on load"), r("b", "decrease speed on load"));
    expect(c).not.toBeNull();
    expect(["high","medium","low"]).toContain(c!.severity);
  });
  it("rules with many shared words produce conflict", () => {
    const d = new RuleConflictDetector();
    const c = d.compareRulePair(r("a", "increase speed on load run"), r("b", "increase speed on load walk"));
    expect(c).not.toBeNull();
  });
});
