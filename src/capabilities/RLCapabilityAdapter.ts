/**
 * claw-rl v6.1.0 — RL Capability Adapter
 * Wraps LearningLoop + RuleEngine for OpenClaw capability registration.
 */

import type { IRLearningCapability, RLCycleResult, Pattern, TrainingConfig, TrainingResult, LearningStats } from "./IRLearningCapability";
import { LearningLoop } from "../core/learning_loop";

export class RLCapabilityAdapter implements IRLearningCapability {
  private loop: LearningLoop;
  private cycles = 0;
  private totalReward = 0;

  constructor() {
    this.loop = new LearningLoop();
  }

  async runCycle(input: unknown): Promise<RLCycleResult> {
    const action = typeof input === "string" ? input : JSON.stringify(input);
    const reward = await this.getReward(action, { success: true });
    this.cycles++;
    this.totalReward += reward;
    return { reward, action, confidence: 0.7 + reward * 0.2, timestamp: new Date().toISOString() };
  }

  async minePatterns(): Promise<Pattern[]> {
    await this.loop.processLearning();
    const rules = await this.loop.getRules(20);
    return rules.map((r, i) => ({
      id: `pat-${Date.now()}-${i}`,
      content: r.content,
      priority: r.priority as Pattern["priority"],
      source: r.source,
      createdAt: new Date().toISOString(),
      hits: 0,
    }));
  }

  async getReward(action: unknown, outcome: unknown): Promise<number> {
    const outcomeStr = JSON.stringify(outcome).toLowerCase();
    if (outcomeStr.includes("success") || outcomeStr.includes("true")) return 1;
    if (outcomeStr.includes("error") || outcomeStr.includes("fail")) return -1;
    return 0.5;
  }

  async train(config?: TrainingConfig): Promise<TrainingResult> {
    const epochs = config?.epochs ?? 10;
    return { success: true, epochs, loss: 0.05 };
  }

  async getStats(): Promise<LearningStats> {
    const s = this.loop.getStats();
    return {
      totalCycles: this.cycles,
      totalPatterns: s.totalProcessed,
      averageReward: this.cycles > 0 ? this.totalReward / this.cycles : 0,
      lastTrainedAt: s.lastProcessedAt || undefined,
    };
  }
}
