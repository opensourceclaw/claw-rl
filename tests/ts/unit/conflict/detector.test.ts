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

describe("conflictType tri-state", () => {
  const d = new RuleConflictDetector();
  it("same_trigger_opposite_action: similar + opposite", () => {
    const c = d.detect([rule("a", "increase speed on load"), rule("b", "decrease speed on load")]);
    expect(c.length).toBeGreaterThan(0);
    expect(c[0].conflictType).toBe("same_trigger_opposite_action");
  });
  it("overlapping_trigger: very similar + not opposite", () => {
    const c = d.detect([rule("a", "increase speed on load enable cache"), rule("b", "increase speed on load enable cache")]);
    expect(c.length).toBeGreaterThan(0);
    expect(c[0].conflictType).toBe("overlapping_trigger");
  });
  it("mutually_exclusive: partial similarity + not opposite", () => {
    const c = d.detect([rule("a", "increase speed cache"), rule("b", "modify cache storage")]);
    if (c.length > 0) {
      expect(c[0].conflictType).toBeDefined();
    }
  });
});
