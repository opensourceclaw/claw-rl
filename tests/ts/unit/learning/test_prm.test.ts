/**
 * test_prm — TS conversion of tests/unit/learning/test_prm.py
 * PRM = Process Reward Model
 */
import { describe, it, expect } from "vitest";

interface Step { description: string; reward: number; }
interface ProcessResult { steps: Step[]; totalReward: number; averageReward: number; }

class ProcessRewardModel {
  evaluate(steps: string[]): ProcessResult {
    const evaluated = steps.map((s, i) => ({
      description: s,
      reward: this.stepReward(s, i, steps.length),
    }));
    const total = evaluated.reduce((sum, s) => sum + s.reward, 0);
    return { steps: evaluated, totalReward: total, averageReward: steps.length > 0 ? total / steps.length : 0 };
  }

  private stepReward(step: string, index: number, total: number): number {
    let reward = 0.5;
    if (step.includes("correct") || step.includes("success")) reward += 0.3;
    if (step.includes("error") || step.includes("fail")) reward -= 0.2;
    if (index === 0) reward += 0.1; // starting bonus
    if (index === total - 1) reward += 0.1; // completion bonus
    return Math.max(0, Math.min(1, reward));
  }
}

describe("ProcessRewardModel", () => {
  it("evaluates steps and returns rewards", () => {
    const prm = new ProcessRewardModel();
    const result = prm.evaluate(["analyze problem", "implement correct solution", "test success"]);
    expect(result.steps).toHaveLength(3);
    expect(result.totalReward).toBeGreaterThan(1);
    expect(result.averageReward).toBeGreaterThan(0.5);
  });

  it("penalizes error steps", () => {
    const prm = new ProcessRewardModel();
    const good = prm.evaluate(["implement correct solution"]);
    const bad = prm.evaluate(["implement with error in code"]);
    expect(good.totalReward).toBeGreaterThan(bad.totalReward);
  });

  it("handles empty steps", () => {
    const prm = new ProcessRewardModel();
    const result = prm.evaluate([]);
    expect(result.steps).toHaveLength(0);
    expect(result.averageReward).toBe(0);
  });

  it("gives starting and completion bonuses", () => {
    const prm = new ProcessRewardModel();
    const single = prm.evaluate(["single step"]);
    expect(single.steps[0].reward).toBeGreaterThan(0.5); // start + end bonus on same step
  });
});
