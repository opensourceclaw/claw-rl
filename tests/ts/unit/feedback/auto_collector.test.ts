/**
 * claw-rl v6.2.0 — AutoFeedbackCollector unit tests
 */
import { describe, it, expect, beforeEach } from "vitest";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return { taskId: "t", success: true, durationMs: 60000, ...partial };
}

describe("AutoFeedbackCollector", () => {
  let collector: AutoFeedbackCollector;

  beforeEach(() => { collector = new AutoFeedbackCollector(); });

  it("collects a task result into a feedback entry", () => {
    const entry = collector.collect(outcome({ taskId: "task-1" }));
    expect(entry).toBeDefined();
    expect(entry!.taskId).toBe("task-1");
    expect(entry!.signals.success).toBe(true);
  });

  it("emits the correct reward for a successful task", () => {
    const entry = collector.collect(outcome({ taskId: "s", success: true, durationMs: 60000 }))!;
    expect(entry.reward).toBe(1.0);
  });

  it("emits the correct reward for a failed task", () => {
    const entry = collector.collect(outcome({ taskId: "f", success: false }))!;
    expect(entry.reward).toBe(-0.5);
  });

  it("does not double-collect the same task within the window", () => {
    collector.collect(outcome({ taskId: "dup" }));
    const second = collector.collect(outcome({ taskId: "dup" }));
    expect(second).toBeUndefined();
    expect(collector.count()).toBe(1);
  });

  it("reports structured collection reasons", () => {
    expect(collector.collectDetailed(outcome({ taskId: "ok" })).reason).toBe("collected");
    expect(collector.collectDetailed(outcome({ taskId: "ok" })).reason).toBe("duplicate");
  });

  it("is disabled when config turns it off", () => {
    const off = new AutoFeedbackCollector({ auto_feedback: false });
    expect(off.isEnabled()).toBe(false);
    expect(off.collect(outcome())).toBeUndefined();
  });

  it("supports hot runtime enable/disable", () => {
    collector.enable(false);
    expect(collector.collect(outcome({ taskId: "a" }))).toBeUndefined();
    collector.enable(true);
    expect(collector.collect(outcome({ taskId: "a" }))).toBeDefined();
  });

  it("exposes deriver and deduplicator internals", () => {
    expect(collector.deriverInstance).toBeDefined();
    expect(collector.deduplicator).toBeDefined();
  });
});
