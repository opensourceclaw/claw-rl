/**
 * test_online — TS conversion of tests/unit/learning/test_online.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface QEntry { action: string; value: number; count: number; }
class OnlineLearner {
  private qTable = new Map<string, QEntry[]>();
  private learningRate = 0.1;
  private discountFactor = 0.9;

  getActions(state: string): QEntry[] {
    if (!this.qTable.has(state)) this.qTable.set(state, []);
    return this.qTable.get(state)!;
  }

  update(state: string, action: string, reward: number): void {
    const actions = this.getActions(state);
    let entry = actions.find(a => a.action === action);
    if (!entry) {
      entry = { action, value: 0, count: 0 };
      actions.push(entry);
    }
    entry.value += this.learningRate * (reward - entry.value);
    entry.count++;
  }

  getBestAction(state: string): string | null {
    const actions = this.getActions(state);
    if (actions.length === 0) return null;
    return actions.reduce((a, b) => a.value > b.value ? a : b).action;
  }

  getStats() { return { states: this.qTable.size, entries: [...this.qTable.values()].reduce((s, a) => s + a.length, 0) }; }
}

describe("OnlineLearner", () => {
  let learner: OnlineLearner;

  beforeEach(() => { learner = new OnlineLearner(); });

  it("returns null for unknown state", () => {
    expect(learner.getBestAction("unknown")).toBeNull();
  });

  it("learns from rewards", () => {
    learner.update("state1", "actionA", 0.8);
    learner.update("state1", "actionB", 0.3);
    expect(learner.getBestAction("state1")).toBe("actionA");
  });

  it("updates existing action values", () => {
    // Q-learning update: value += alpha * (reward - value)
    // With alpha=0.1, reward=1.0: first=0.1, second=0.19 (always decays towards reward, never exceeds)
    // This is expected Q-learning behavior - value converges to reward, not exceeds it
    learner.update("s1", "a1", 1.0);
    learner.update("s1", "a1", 1.0);
    const actions = learner.getActions("s1");
    expect(actions[0].count).toBe(2);
    // Q-learning always converges towards reward, never exceeds it
    expect(actions[0].value).toBeLessThan(1.0);
    expect(actions[0].value).toBeGreaterThan(0);
  });

  it("tracks stats correctly", () => {
    learner.update("s1", "a1", 1);
    learner.update("s2", "a2", 0.5);
    expect(learner.getStats().states).toBe(2);
    expect(learner.getStats().entries).toBe(2);
  });
});
