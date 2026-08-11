/**
 * claw-rl v6.2.0 — End-to-end integration: task completion → feedback entry
 */
import { describe, it, expect } from "vitest";
import { TaskCompletionHook } from "../../../../src/hooks/TaskCompletionHook.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return { taskId: "t", success: true, durationMs: 60000, ...partial };
}

describe("Task → Feedback integration", () => {
  it("captures a successful task end-to-end", () => {
    const hook = new TaskCompletionHook();
    const entry = hook.complete(outcome({ taskId: "task-success" }));
    expect(entry!.taskId).toBe("task-success");
    expect(entry!.reward).toBe(1.0);
    expect(entry!.signals.success).toBe(true);
  });

  it("captures a failed build task with negative reward", () => {
    const hook = new TaskCompletionHook();
    const entry = hook.complete(outcome({ taskId: "task-build-fail", success: false }));
    expect(entry!.reward).toBe(-0.5);
    expect(entry!.signals.success).toBe(false);
  });

  it("captures a timed-out task with the timeout penalty", () => {
    const hook = new TaskCompletionHook();
    const entry = hook.complete(outcome({ taskId: "task-timeout", success: false, timedOut: true, durationMs: 300000 }));
    expect(entry!.reward).toBe(-0.3);
  });

  it("feeds captured feedback to a downstream learning listener", () => {
    const hook = new TaskCompletionHook();
    let received: number | undefined;
    hook.onComplete((e) => { received = e.reward; });
    hook.complete(outcome({ taskId: "listener-feed", success: true }));
    expect(received).toBe(1.0);
  });

  it("filters duplicate emissions across a pipeline run", () => {
    const hook = new TaskCompletionHook();
    let listenerCalls = 0;
    hook.onComplete(() => { listenerCalls++; });
    // Same task reported twice (e.g. retry) within the dedup window
    hook.complete(outcome({ taskId: "retry-task", success: true }));
    hook.complete(outcome({ taskId: "retry-task", success: true }));
    expect(listenerCalls).toBe(1);
    expect(hook.getFeedback().length).toBe(1);
  });

  it("collects feedback for a mixed batch of tasks via pipeline", () => {
    const hook = new TaskCompletionHook();
    const tasks: TaskOutcome[] = [
      outcome({ taskId: "a", success: true }),
      outcome({ taskId: "b", success: false }),
      outcome({ taskId: "c", success: true, durationMs: 1000 }),
    ];
    for (const t of tasks) hook.complete(t);
    expect(hook.getFeedback().length).toBe(3);
    expect(hook.getFeedback()[1].reward).toBe(-0.5);
  });
});
