// claw-rl v5.7.0 — EvolutionSystem
export { SelfEvolver } from "./evolver";
export { StrategyOptimizer } from "./optimizer";
export { CapabilityExpander } from "./expander";

import { SelfEvolver } from "./evolver";
import { StrategyOptimizer } from "./optimizer";
import { CapabilityExpander } from "./expander";
import type { ContinualSystem } from "../continual";
import type { MetaSystem } from "../meta";

export class EvolutionSystem {
  private evolver: SelfEvolver;
  private optimizer: StrategyOptimizer;
  private expander: CapabilityExpander;

  constructor(cs: ContinualSystem, ms: MetaSystem) {
    this.evolver = new SelfEvolver(cs, ms);
    this.optimizer = new StrategyOptimizer();
    this.expander = new CapabilityExpander(undefined, cs);
  }

  runCycle(metrics: Record<string, number>, domains: string[]) {
    return {
      proposals: this.evolver.review(metrics),
      optimization: this.optimizer.optimize(),
      expansions: this.expander.proposeExpansion(this.expander.scanGaps(domains)),
    };
  }

  recordTrainingResult(successRate: number): void {
    this.optimizer.recordPerformance(successRate);
  }
}
