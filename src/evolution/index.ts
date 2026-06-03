// claw-rl v5.7.0 — EvolutionSystem orchestrator (Self-Evolution)
// Learn → Meta-learn → Self-improve: the full closed loop.

import { SelfEvolver } from "./evolver";
import type { EvolutionProposal } from "./evolver";
import { StrategyOptimizer } from "./optimizer";
import type { OptimizationResult } from "./optimizer";
import { CapabilityExpander } from "./expander";
import type { ExpansionProposal } from "./expander";
import type { ContinualSystem } from "../continual";
import type { MetaSystem } from "../meta";

export class EvolutionSystem {
  readonly evolver: SelfEvolver;
  readonly optimizer: StrategyOptimizer;
  readonly expander: CapabilityExpander;

  constructor(continualSystem: ContinualSystem, metaSystem: MetaSystem, muse?: any) {
    this.evolver = new SelfEvolver(continualSystem, metaSystem, muse);
    this.optimizer = new StrategyOptimizer();
    this.expander = new CapabilityExpander(muse, continualSystem);
  }

  runCycle(
    currentMetrics: {
      totalTasks: number;
      avgSuccessRate: number;
      metaTrainLoss: number;
      exploreVsExploitRatio: number;
      knowledgeEntries: number;
    },
    domains: string[]
  ): {
    proposals: EvolutionProposal[];
    optimization: OptimizationResult | null;
    expansions: ExpansionProposal[];
  } {
    const proposals = this.evolver.review(currentMetrics);
    const optimization = this.optimizer.optimize();
    const gaps = this.expander.scanGaps(domains);
    const expansions = this.expander.proposeExpansion(gaps);

    return { proposals, optimization, expansions };
  }

  recordTrainingResult(successRate: number): void {
    this.optimizer.recordPerformance(successRate);
  }
}

export { SelfEvolver } from "./evolver";
export type { EvolutionProposal } from "./evolver";
export { StrategyOptimizer } from "./optimizer";
export type { StrategyConfig, OptimizationResult } from "./optimizer";
export { CapabilityExpander } from "./expander";
export type { CapabilityGap, ExpansionProposal } from "./expander";
