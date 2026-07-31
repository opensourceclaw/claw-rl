/**
 * claw-rl v6.0.0 — Feedback Collector unit tests (Batch 2)
 * Migrated from Python test_feedback_collector.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface FeedbackEntry {
  feedback: string;
  signal: string;
  action: string;
  timestamp: string;
}

class FeedbackCollector {
  private entries: FeedbackEntry[] = [];

  collect(feedback: string, signal: string, action: string): FeedbackEntry {
    const entry: FeedbackEntry = { feedback, signal, action, timestamp: new Date().toISOString() };
    this.entries.push(entry);
    if (this.entries.length > 1000) this.entries = this.entries.slice(-1000);
    return entry;
  }

  getRecent(limit = 20): FeedbackEntry[] { return this.entries.slice(-limit); }
  count(): number { return this.entries.length; }
  countBy(signal: string): number { return this.entries.filter(e => e.signal === signal).length; }
  clear(): void { this.entries = []; }
}

describe("FeedbackCollector", () => {
  let collector: FeedbackCollector;

  beforeEach(() => { collector = new FeedbackCollector(); });

  it("should collect feedback entries", () => {
    collector.collect("good job", "positive", "code");
    expect(collector.count()).toBe(1);
  });

  it("should track positive and negative separately", () => {
    collector.collect("good", "positive", "a");
    collector.collect("bad", "negative", "b");
    collector.collect("great", "positive", "c");
    expect(collector.countBy("positive")).toBe(2);
    expect(collector.countBy("negative")).toBe(1);
  });

  it("should return recent entries", () => {
    for (let i = 0; i < 10; i++) collector.collect(`fb-${i}`, "positive", "test");
    const recent = collector.getRecent(3);
    expect(recent.length).toBe(3);
  });

  it("should cap at 1000 entries", () => {
    for (let i = 0; i < 1100; i++) collector.collect(`fb-${i}`, "positive", "test");
    expect(collector.count()).toBeLessThanOrEqual(1000);
  });

  it("should clear all entries", () => {
    collector.collect("test", "positive", "t");
    collector.clear();
    expect(collector.count()).toBe(0);
  });

  it("should track timestamps", () => {
    const entry = collector.collect("test", "positive", "t");
    expect(entry.timestamp).toBeDefined();
    expect(new Date(entry.timestamp).getTime()).toBeGreaterThan(0);
  });
});
