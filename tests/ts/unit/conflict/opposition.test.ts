import { describe, it, expect } from "vitest";
import { RuleConflictDetector } from "../../../../src/conflict/RuleConflictDetector";
import type { LearnedRule } from "../../../../src/types";

function r(id: string, c: string): LearnedRule { return { ruleId: id, content: c, confidence: 0.8, source: "test", createdAt: Date.now(), hits: 5 }; }

describe("actionOpposition", () => {
  const pairs = [["increase", "decrease"], ["enable", "disable"], ["add", "remove"], ["allow", "block"]];
  for (const [a, b] of pairs) {
    it(`${a} vs ${b}`, () => {
      const d = new RuleConflictDetector();
      const c = d.compareRulePair(r("a", `${a} speed`), r("b", `${b} speed`));
      expect(c).not.toBeNull();
      expect(c!.actionOpposition).toBe(true);
    });
  }
  it("reverse order also detected", () => {
    const d = new RuleConflictDetector();
    const c = d.compareRulePair(r("a", "decrease speed"), r("b", "increase speed"));
    expect(c!.actionOpposition).toBe(true);
  });
});
