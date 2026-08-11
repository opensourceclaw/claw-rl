/**
 * claw-rl v6.2.0 — Batch collection & dedup tests
 */
import { describe, it, expect, beforeEach } from "vitest";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

function outcome(taskId: string, success = true, durationMs = 60000): TaskOutcome {
  return { taskId, success, durationMs };
}

describe("AutoFeedbackCollector batch", () => {
  let collector: AutoFeedbackCollector;
  beforeEach(() => { collector = new AutoFeedbackCollector(); });

  it("collects a batch of distinct tasks", () => {
    const entries = collector.collectBatch([
      outcome("a"), outcome("b"), outcome("c"),
    ]);
    expect(entries.length).toBe(3);
  });

  it("deduplicates duplicates inside a batch", () => {
    const entries = collector.collectBatch([
      outcome("dup"), outcome("dup"), outcome("other"),
    ]);
    expect(entries.length).toBe(2);
  });

  it("returns an empty array for an empty batch", () => {
    expect(collector.collectBatch([])).toEqual([]);
  });

  it("ignores invalid entries within a batch", () => {
    const entries = collector.collectBatch([
      outcome("valid"),
      { success: true, durationMs: 10 } as TaskOutcome,
    ]);
    expect(entries.length).toBe(1);
  });

  it("aggregates a batch across the collector history", () => {
    collector.collectBatch([outcome("x"), outcome("y")]);
    expect(collector.count()).toBe(2);
    expect(collector.all().map((e) => e.taskId)).toEqual(["x", "y"]);
  });

  it("zeros out when cleared after a batch", () => {
    collector.collectBatch([outcome("p"), outcome("q")]);
    collector.clear();
    expect(collector.count()).toBe(0);
    expect(collector.all()).toEqual([]);
  });
});
