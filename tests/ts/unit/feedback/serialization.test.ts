/**
 * claw-rl v6.2.0 — FeedbackEntry JSON serialization tests
 */
import { describe, it, expect } from "vitest";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import type { FeedbackEntry } from "../../../../src/feedback/types.js";

function outcome(taskId: string, success: boolean, durationMs = 60000) {
  return { taskId, success, durationMs };
}

describe("FeedbackEntry serialization", () => {
  let collector: AutoFeedbackCollector;
  beforeEach(() => { collector = new AutoFeedbackCollector(); });

  it("round-trips a feedback entry through JSON", () => {
    const entry = collector.collect(outcome("ser-task", true))!;
    const json = JSON.stringify(entry);
    const parsed = JSON.parse(json) as FeedbackEntry;
    expect(parsed.taskId).toBe(entry.taskId);
    expect(parsed.reward).toBe(entry.reward);
    expect(parsed.timestamp).toBe(entry.timestamp);
    expect(parsed.signals).toEqual(entry.signals);
  });

  it("serializes an entire collected collection", () => {
    collector.collect(outcome("a", true));
    collector.collect(outcome("b", false));
    const json = JSON.stringify(collector.all());
    const parsed = JSON.parse(json) as FeedbackEntry[];
    expect(parsed.length).toBe(2);
  });

  it("preserves rawOutcome after serialization", () => {
    const entry = collector.collect({ ...outcome("raw", true), metadata: { tool: "tzst" } })!;
    const parsed = JSON.parse(JSON.stringify(entry)) as FeedbackEntry;
    expect(parsed.rawOutcome.metadata).toEqual({ tool: "tzst" });
  });

  it("produces stable numeric fields after round-trip", () => {
    const entry = collector.collect(outcome("stable", true, 30000))!;
    const parsed = JSON.parse(JSON.stringify(entry)) as FeedbackEntry;
    expect(typeof parsed.reward).toBe("number");
    expect(typeof parsed.timestamp).toBe("number");
    expect(Number.isFinite(parsed.reward)).toBe(true);
  });

  it("is stringifiable when empty", () => {
    expect(JSON.stringify(collector.all())).toBe("[]");
  });
});
