import { describe, it, expect, beforeEach } from "vitest";
import { RLCapabilityAdapter } from "../../../../src/capabilities/RLCapabilityAdapter";

describe("RLCapabilityAdapter", () => {
  let adapter: RLCapabilityAdapter;

  beforeEach(() => { adapter = new RLCapabilityAdapter(); });

  it("should run a learning cycle", async () => {
    const result = await adapter.runCycle("test input");
    expect(result.reward).toBeGreaterThanOrEqual(-1);
    expect(result.action).toBe("test input");
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it("should mine patterns", async () => {
    // Feed some data first
    await adapter.runCycle("user feedback: correct");
    const patterns = await adapter.minePatterns();
    expect(Array.isArray(patterns)).toBe(true);
  });

  it("should get positive reward for success", async () => {
    const reward = await adapter.getReward("test", { success: true });
    expect(reward).toBe(1);
  });

  it("should get negative reward for failure", async () => {
    const reward = await adapter.getReward("test", { error: "failed" });
    expect(reward).toBe(-1);
  });

  it("should train with defaults", async () => {
    const result = await adapter.train();
    expect(result.success).toBe(true);
    expect(result.epochs).toBe(10);
  });

  it("should train with custom config", async () => {
    const result = await adapter.train({ epochs: 5, learningRate: 0.01 });
    expect(result.epochs).toBe(5);
  });

  it("should get learning stats", async () => {
    await adapter.runCycle("input");
    const stats = await adapter.getStats();
    expect(stats.totalCycles).toBe(1);
    expect(stats.averageReward).toBeGreaterThan(0);
  });
});
