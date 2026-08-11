/**
 * claw-rl v6.2.0 — Integration: auto feedback → learning loop
 */
import { describe, it, expect } from "vitest";
import { AutoFeedbackCollector } from "../../../../src/feedback/AutoFeedbackCollector.js";
import { LearningLoop } from "../../../../src/core/learning_loop.js";
import type { FeedbackEntry, TaskOutcome } from "../../../../src/feedback/types.js";

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return { taskId: "t", success: true, durationMs: 60000, ...partial };
}

/** Bridge a FeedbackEntry into the LearningLoop's signal stream. */
function bridge(entry: FeedbackEntry): string {
  return entry.rawOutcome.success
    ? `task ${entry.taskId} completed correctly, good`
    : `task ${entry.taskId} failed wrong error`;
}

describe("Feedback → Learning Loop integration", () => {
  it("routes a captured feedback entry into the learning loop", () => {
    const collector = new AutoFeedbackCollector();
    const loop = new LearningLoop();
    const entry = collector.collect(outcome({ taskId: "t1", success: true }))!;
    loop.processFeedback(bridge(entry), entry.taskId);
    expect(loop.getStats().totalProcessed).toBe(1);
  });

  it("registers positive reward for successful feedback", () => {
    const collector = new AutoFeedbackCollector();
    const loop = new LearningLoop();
    const entry = collector.collect(outcome({ taskId: "pos", success: true }))!;
    loop.processFeedback(bridge(entry), entry.taskId);
    expect(loop.getStats().positiveRewards).toBe(1);
  });

  it("registers negative reward for failed feedback", () => {
    const collector = new AutoFeedbackCollector();
    const loop = new LearningLoop();
    const entry = collector.collect(outcome({ taskId: "neg", success: false }))!;
    loop.processFeedback(bridge(entry), entry.taskId);
    expect(loop.getStats().negativeRewards).toBe(1);
  });

  it("derives a matching reward in both collector and loop for success", () => {
    const collector = new AutoFeedbackCollector();
    const loop = new LearningLoop();
    const entry = collector.collect(outcome({ taskId: "same", success: true }))!;
    const result = loop.processFeedback(bridge(entry), entry.taskId);
    expect(entry.reward).toBe(1.0);
    expect(result.reward).toBe(1);
  });

  it("keeps the loop rule store updated from captured feedback", async () => {
    const collector = new AutoFeedbackCollector();
    const loop = new LearningLoop();
    const entry = collector.collect(outcome({ taskId: "learn", success: false }))!;
    loop.processFeedback("you should fix the failing task instead of skipping", entry.taskId);
    await loop.processLearning();
    const rules = await loop.getRules(10);
    expect(rules.length).toBeGreaterThanOrEqual(1);
  });

  it("processes a batch of feedback entries through the loop", () => {
    const collector = new AutoFeedbackCollector();
    const loop = new LearningLoop();
    const entries = collector.collectBatch([
      outcome({ taskId: "b1", success: true }),
      outcome({ taskId: "b2", success: false }),
    ]);
    for (const e of entries) loop.processFeedback(bridge(e), e.taskId);
    expect(loop.getStats().totalProcessed).toBe(2);
  });
});
