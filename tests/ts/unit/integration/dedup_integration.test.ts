/**
 * claw-rl v6.2.0 — Integration: deduplication across collection pipeline
 */
import { describe, it, expect } from "vitest";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import { TaskCompletionHook } from "../../../../src/hooks/TaskCompletionHook.js";
import { Deduplicator } from "../../../../src/feedback/Deduplicator.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return { taskId: "t", success: true, durationMs: 60000, ...partial };
}

describe("Dedup integration", () => {
  it("prevents the collector from double-counting a shared task", () => {
    const collector = new AutoFeedbackCollector();
    const a1 = collector.collect(outcome({ taskId: "shared" }))!;
    const a2 = collector.collect(outcome({ taskId: "shared" }));
    expect(a2).toBeUndefined();
    a1; // intentional: capture exists
  });

  it("re-collects after the window elapses", () => {
    const collector = new AutoFeedbackCollector({ feedback: { dedupWindowMs: 1000 } });
    collector.collect(outcome({ taskId: "windowed" }));
    collector.deduplicator.prune(Date.now() + 2000);
    const second = collector.collect(outcome({ taskId: "windowed" }));
    expect(second).toBeDefined();
  });

  it("applies dedup in batch collection", () => {
    const collector = new AutoFeedbackCollector();
    const batch = collector.collectBatch([
      outcome({ taskId: "x", success: true }),
      outcome({ taskId: "x", success: true }),
      outcome({ taskId: "y", success: true }),
    ]);
    expect(batch.length).toBe(2);
  });

  it("deduplicates across collector and downstream hook usage", () => {
    const hook = new TaskCompletionHook();
    hook.complete(outcome({ taskId: "cross", success: true }));
    const second = hook.complete(outcome({ taskId: "cross", success: false }));
    expect(second).toBeUndefined();
    expect(hook.getFeedback().length).toBe(1);
  });

  it("exposes a standalone deduplicator for direct use", () => {
    const d = new Deduplicator(1000);
    expect(d.isNew("t", 0)).toBe(true);
    expect(d.isNew("t", 500)).toBe(false);
  });
});
