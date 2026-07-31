/**
 * claw-rl v6.0.0 — Experience Replay unit tests (Batch 2)
 * Migrated from Python test_experience_replay.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface Experience {
  state: string; action: string; reward: number; nextState: string;
  timestamp: string; priority: number;
}

class ExperienceReplay {
  private buffer: Experience[] = [];
  private capacity: number;

  constructor(capacity = 100) { this.capacity = capacity; }

  add(exp: Omit<Experience, "timestamp" | "priority">): void {
    const entry: Experience = {
      ...exp,
      timestamp: new Date().toISOString(),
      priority: Math.abs(exp.reward),
    };
    this.buffer.push(entry);
    if (this.buffer.length > this.capacity) this.buffer.shift();
  }

  sample(batchSize: number): Experience[] {
    const shuffled = [...this.buffer].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(batchSize, shuffled.length));
  }

  samplePrioritized(batchSize: number): Experience[] {
    const sorted = [...this.buffer].sort((a, b) => b.priority - a.priority);
    return sorted.slice(0, Math.min(batchSize, sorted.length));
  }

  size(): number { return this.buffer.length; }
  clear(): void { this.buffer = []; }
}

describe("ExperienceReplay", () => {
  let replay: ExperienceReplay;

  beforeEach(() => { replay = new ExperienceReplay(50); });

  it("should add and retrieve experiences", () => {
    replay.add({ state: "s1", action: "a1", reward: 1, nextState: "s2" });
    expect(replay.size()).toBe(1);
  });

  it("should respect capacity", () => {
    for (let i = 0; i < 60; i++) replay.add({ state: `s${i}`, action: "a", reward: 0, nextState: "n" });
    expect(replay.size()).toBeLessThanOrEqual(50);
  });

  it("should sample random batch", () => {
    for (let i = 0; i < 10; i++) replay.add({ state: `s${i}`, action: "a", reward: i, nextState: "n" });
    const batch = replay.sample(5);
    expect(batch.length).toBe(5);
  });

  it("should prioritize high-reward experiences", () => {
    replay.add({ state: "s1", action: "a", reward: 0, nextState: "n" });
    replay.add({ state: "s2", action: "a", reward: 5, nextState: "n" });
    replay.add({ state: "s3", action: "a", reward: -1, nextState: "n" });
    const top = replay.samplePrioritized(1);
    expect(top[0].reward).toBe(5);
  });

  it("should not exceed buffer for small batch", () => {
    replay.add({ state: "s1", action: "a", reward: 1, nextState: "n" });
    const batch = replay.sample(10);
    expect(batch.length).toBe(1);
  });

  it("should clear buffer", () => {
    replay.add({ state: "s", action: "a", reward: 1, nextState: "n" });
    replay.clear();
    expect(replay.size()).toBe(0);
  });
});
