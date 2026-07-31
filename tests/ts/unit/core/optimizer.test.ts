/**
 * claw-rl v6.0.0 — Optimizer unit tests (Batch 3)
 * Migrated from Python test_optimizer.py, test_mab.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface Arm { id: string; pulls: number; rewards: number; }

class MABOptimizer {
  private arms: Map<string, Arm> = new Map();
  private epsilon = 0.1;

  addArm(id: string): void { if (!this.arms.has(id)) this.arms.set(id, { id, pulls: 0, rewards: 0 }); }

  selectArm(): string {
    const armList = Array.from(this.arms.values());
    if (Math.random() < this.epsilon) return armList[Math.floor(Math.random() * armList.length)].id;
    return armList.sort((a, b) => {
      const aV = a.pulls > 0 ? a.rewards / a.pulls : 0;
      const bV = b.pulls > 0 ? b.rewards / b.pulls : 0;
      return bV - aV;
    })[0].id;
  }

  updateArm(id: string, reward: number): void {
    const arm = this.arms.get(id);
    if (arm) { arm.pulls++; arm.rewards += reward; }
  }

  getBestArm(): string {
    let best = ""; let bestVal = -Infinity;
    for (const a of this.arms.values()) {
      const val = a.pulls > 0 ? a.rewards / a.pulls : 0;
      if (val > bestVal) { bestVal = val; best = a.id; }
    }
    return best;
  }

  armCount(): number { return this.arms.size; }
}

describe("MABOptimizer", () => {
  let mab: MABOptimizer;

  beforeEach(() => { mab = new MABOptimizer(); });

  it("should add arms", () => {
    mab.addArm("a"); mab.addArm("b");
    expect(mab.armCount()).toBe(2);
  });

  it("should select arm via epsilon-greedy", () => {
    mab.addArm("a"); mab.addArm("b");
    const selected = mab.selectArm();
    expect(["a", "b"]).toContain(selected);
  });

  it("should update arm rewards", () => {
    mab.addArm("a");
    mab.updateArm("a", 1);
    mab.updateArm("a", 0);
    expect(mab.getBestArm()).toBe("a");
  });

  it("should find best performing arm", () => {
    mab.addArm("a"); mab.updateArm("a", 1); mab.updateArm("a", 1);
    mab.addArm("b"); mab.updateArm("b", 0);
    expect(mab.getBestArm()).toBe("a");
  });

  it("should avoid duplicate arms", () => {
    mab.addArm("a"); mab.addArm("a");
    expect(mab.armCount()).toBe(1);
  });
});
