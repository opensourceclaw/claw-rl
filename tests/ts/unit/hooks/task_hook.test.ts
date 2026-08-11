/**
 * claw-rl v6.2.0 — TaskCompletionHook unit tests
 */
import { describe, it, expect, beforeEach } from "vitest";
import { TaskCompletionHook, createTaskCompletionHook } from "../../../../src/hooks/TaskCompletionHook.js";
import type { FeedbackEntry, TaskOutcome } from "../../../../src/feedback/types.js";

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return {
    taskId: "t1",
    success: true,
    durationMs: 1000,
    ...partial,
  };
}

describe("TaskCompletionHook", () => {
  let hook: TaskCompletionHook;

  beforeEach(() => { hook = new TaskCompletionHook(); });

  it("auto-captures feedback on task completion", () => {
    const entry = hook.complete(outcome());
    expect(entry).toBeDefined();
    expect(entry!.taskId).toBe("t1");
    expect(hook.count()).toBe(1);
  });

  it("returns undefined when the task is a duplicate", () => {
    hook.complete(outcome({ taskId: "dup" }));
    const second = hook.complete(outcome({ taskId: "dup" }));
    expect(second).toBeUndefined();
    expect(hook.count()).toBe(1);
  });

  it("notifies listeners on capture", () => {
    const captured: FeedbackEntry[] = [];
    hook.onComplete((e) => captured.push(e));
    hook.complete(outcome({ taskId: "listen" }));
    expect(captured.length).toBe(1);
    expect(captured[0].taskId).toBe("listen");
  });

  it("is enabled by default and can be toggled off", () => {
    expect(hook.enabled()).toBe(true);
    hook.enable(false);
    expect(hook.enabled()).toBe(false);
    const entry = hook.complete(outcome());
    expect(entry).toBeUndefined();
    expect(hook.count()).toBe(0);
  });

  it("can be re-enabled after being disabled", () => {
    hook.enable(false);
    hook.enable(true);
    expect(hook.complete(outcome({ taskId: "t5" }))).toBeDefined();
  });

  it("ignores invalid task outcomes", () => {
    hook.complete({ taskId: "", success: true, durationMs: 10 } as TaskOutcome);
    expect(hook.count()).toBe(0);
  });

  it("tracks all captured feedback entries", () => {
    hook.complete(outcome({ taskId: "a" }));
    hook.complete(outcome({ taskId: "b" }));
    expect(hook.getFeedback().map((e) => e.taskId)).toEqual(["a", "b"]);
  });

  it("creates a hook from a full config object via factory", () => {
    const h = createTaskCompletionHook({ auto_feedback: true, feedback: { dedupWindowMs: 1000, rewardMapping: { success: 1, failure: -1, timeout: -0.5, efficiencyMaxBonus: 0.2 } } });
    expect(h.complete(outcome())).toBeDefined();
  });
});
