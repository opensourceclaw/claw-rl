/**
 * claw-rl v6.0.0 — LearningLoop unit tests (Batch 1)
 * Migrated from Python test_learning_loop.py
 */
import { describe, it, expect, beforeEach } from "vitest";
import { LearningLoop } from "../../../../src/core/learning_loop.js";

describe("LearningLoop", () => {
  let loop: LearningLoop;

  beforeEach(() => {
    loop = new LearningLoop();
  });

  it("should process positive feedback", () => {
    const result = loop.processFeedback("that was correct, good job", "code");
    expect(result.reward).toBe(1);
    expect(result.priority).toBe("medium");
  });

  it("should process negative feedback", () => {
    const result = loop.processFeedback("this is wrong and bad", "code");
    expect(result.reward).toBe(-1);
    expect(result.priority).toBe("high");
  });

  it("should extract hints from feedback", () => {
    const result = loop.processFeedback("you should use a different approach instead", "code");
    expect(result.hint).toBeDefined();
  });

  it("should track stats", () => {
    loop.processFeedback("correct", "code");
    loop.processFeedback("wrong error", "code");
    const stats = loop.getStats();
    expect(stats.totalProcessed).toBe(2);
    expect(stats.positiveRewards).toBe(1);
    expect(stats.negativeRewards).toBe(1);
  });

  it("should return recent results", () => {
    loop.processFeedback("good", "a");
    loop.processFeedback("bad error", "b");
    const recent = loop.recent(1);
    expect(recent.length).toBe(1);
    expect(recent[0].action).toBe("b");
  });

  it("should queue feedback for learning", async () => {
    await loop.queueFeedback("good feedback", "positive", "code");
    const stats = loop.getStats();
    expect(stats.totalProcessed).toBe(1);
  });

  it("should get learned rules", async () => {
    loop.processFeedback("you should try method X instead", "code");
    await loop.processLearning();
    const rules = await loop.getRules(10);
    expect(rules.length).toBeGreaterThan(0);
  });

  it("should reset state", () => {
    loop.processFeedback("good", "test");
    loop.reset();
    expect(loop.getStats().totalProcessed).toBe(0);
  });
});
