/**
 * claw-rl v6.2.0 — SignalDeriver & collector edge cases (null/undefined/empty)
 */
import { describe, it, expect } from "vitest";
import { SignalDeriver } from "../../../../src/reward/SignalDeriver.js";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import { Deduplicator } from "../../../../src/feedback/Deduplicator.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

describe("Edge cases", () => {
  it("derives successfully when durationMs is 0", () => {
    const d = new SignalDeriver();
    expect(d.derive({ taskId: "t", success: true, durationMs: 0 })).toBeGreaterThanOrEqual(1.0);
  });

  it("derives successfully when durationMs is missing (treated as 0)", () => {
    const d = new SignalDeriver();
    expect(d.derive({ taskId: "t", success: true, durationMs: undefined as unknown as number })).toBeGreaterThanOrEqual(1.0);
  });

  it("derives a valid reward for negative duration (clamped to fast)", () => {
    const d = new SignalDeriver();
    const r = d.derive({ taskId: "t", success: true, durationMs: -5 });
    expect(r).toBeGreaterThanOrEqual(1.0);
    expect(Number.isFinite(r)).toBe(true);
  });

  it("handles timedOut success flag gracefully (timeout wins)", () => {
    const d = new SignalDeriver();
    expect(d.derive({ taskId: "t", success: true, timedOut: true, durationMs: 9999 })).toBe(-0.3);
  });

  it("collector rejects a null/undefined task result", () => {
    const c = new AutoFeedbackCollector();
    expect(c.collect(undefined as unknown as TaskOutcome)).toBeUndefined();
    expect(c.collect(null as unknown as TaskOutcome)).toBeUndefined();
  });

  it("collector rejects an empty task result object", () => {
    const c = new AutoFeedbackCollector();
    expect(c.collect({} as TaskOutcome)).toBeUndefined();
  });

  it("deduplicator handles empty and no-op operations", () => {
    const d = new Deduplicator(1000);
    expect(d.prune(Date.now())).toBe(0);
    d.clear();
    expect(d.size).toBe(0);
  });
});
