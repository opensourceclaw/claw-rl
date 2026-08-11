import { describe, it, expect } from "vitest";
import { ConflictResolver } from "../../../../src/conflict/ConflictResolver";

describe("override", () => {
  it("applyOverride stores decision", () => {
    const r = new ConflictResolver();
    r.applyOverride("c1", { conflictId: "c1", suggestedAction: "keep_a", reasoning: "test", score: 0.8 });
    expect(r.getOverride("c1")).toBeDefined();
    expect(r.getOverride("c1")!.suggestedAction).toBe("keep_a");
  });
});
