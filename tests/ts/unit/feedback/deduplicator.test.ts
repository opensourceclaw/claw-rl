/**
 * claw-rl v6.2.0 — Deduplicator unit tests
 */
import { describe, it, expect, beforeEach } from "vitest";
import { Deduplicator } from "../../../../src/feedback/Deduplicator.js";

describe("Deduplicator", () => {
  let dedup: Deduplicator;

  beforeEach(() => { dedup = new Deduplicator(3600000); });

  it("accepts a task id that has not been seen", () => {
    expect(dedup.isNew("task-a", 1000)).toBe(true);
  });

  it("rejects the same task id within the window", () => {
    dedup.isNew("task-a", 1000);
    expect(dedup.isNew("task-a", 2000)).toBe(false);
  });

  it("allows distinct task ids", () => {
    dedup.isNew("a", 1000);
    expect(dedup.isNew("b", 1000)).toBe(true);
  });

  it("allows a task id again after the window elapses", () => {
    dedup.isNew("task-a", 1000);
    expect(dedup.isNew("task-a", 1000 + 3600000)).toBe(true);
  });

  it("prunes stale entries outside the window", () => {
    dedup.isNew("old", 0);
    expect(dedup.size).toBe(1);
    dedup.prune(1000 + 3600000);
    expect(dedup.size).toBe(0);
  });

  it("clears all tracked state", () => {
    dedup.isNew("a", 1);
    dedup.isNew("b", 1);
    dedup.clear();
    expect(dedup.size).toBe(0);
    expect(dedup.isNew("a", 1)).toBe(true);
  });

  it("uses the default 1h window when none is provided", () => {
    const d = new Deduplicator();
    expect(d.windowMsValue).toBe(3600000);
  });
});
