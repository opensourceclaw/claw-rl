import { describe, it, expect } from "vitest";
import { RuleConflictDetector } from "../../../../src/conflict/RuleConflictDetector";
import type { LearnedRule } from "../../../../src/types";

function rule(id: string, content: string): LearnedRule {
  return { ruleId: id, content, confidence: 0.8, source: "test", createdAt: Date.now(), hits: 5 };
}

describe("RuleConflictDetector", () => {
  it("detects opposite actions", () => {
    const d = new RuleConflictDetector();
    const conflicts = d.detect([rule("a", "increase speed"), rule("b", "decrease speed")]);
    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts[0].actionOpposition).toBe(true);
  });

  it("no conflict for unrelated rules", () => {
    const d = new RuleConflictDetector();
    expect(d.detect([rule("a", "foo bar baz"), rule("b", "x y z w")]).length).toBe(0);
  });
});
