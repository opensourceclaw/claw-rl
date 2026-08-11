/**
 * claw-rl v6.2.0 — FeedbackEntry structure tests
 */
import { describe, it, expect } from "vitest";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import type { FeedbackEntry, TaskOutcome } from "../../../../src/feedback/types.js";

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return { taskId: "t", success: true, durationMs: 60000, timedOut: false, metadata: { step: 1 }, ...partial };
}

describe("FeedbackEntry", () => {
  let collector: AutoFeedbackCollector;
  beforeEach(() => { collector = new AutoFeedbackCollector(); });

  it("exposes required fields on a collected entry", () => {
    const entry = collector.collect(outcome({ taskId: "e1" }))!;
    expect(typeof entry.taskId).toBe("string");
    expect(typeof entry.timestamp).toBe("number");
    expect(typeof entry.reward).toBe("number");
    expect(typeof entry.signals).toBe("object");
    expect(typeof entry.rawOutcome).toBe("object");
  });

  it("carries success, duration and efficiency signals", () => {
    const entry = collector.collect(outcome({ taskId: "sig", success: true, durationMs: 30000 }))!;
    expect(entry.signals.success).toBe(true);
    expect(entry.signals.durationMs).toBe(30000);
    expect(entry.signals.efficiency).toBeGreaterThan(0);
  });

  it("preserves raw outcome details", () => {
    const entry = collector.collect(outcome({ taskId: "raw", metadata: { tool: "tsc" } }))!;
    expect(entry.rawOutcome.metadata).toEqual({ tool: "tsc" });
    expect(entry.rawOutcome.taskId).toBe("raw");
  });

  it("types a fully-formed feedback entry correctly", () => {
    const entry: FeedbackEntry = {
      taskId: "x",
      timestamp: 12345,
      reward: 0.75,
      signals: { success: true, durationMs: 100, efficiency: 0.8 },
      rawOutcome: { taskId: "x", success: true, durationMs: 100 },
    };
    expect(entry.reward).toBe(0.75);
    expect(entry.signals.efficiency).toBe(0.8);
  });
});
