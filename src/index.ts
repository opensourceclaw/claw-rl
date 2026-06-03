// claw-rl v5.8.0 — Public API (TypeScript)
export { ThompsonSampling, ThompsonArm } from "./mab/thompson";
export { EpsilonGreedy } from "./mab/epsilon_greedy";
export { RuleEngine } from "./rules/rule_engine";
export type * from "./types";

// Continual Learning (v5.5.0)
export { ContinualSystem } from "./continual";
export { ContinualLearner } from "./continual/learner";
export type { TaskSnapshot } from "./continual/learner";
export { ForgettingPreventer } from "./continual/forgetting";
export type { ImportanceEstimate } from "./continual/forgetting";
export { KnowledgeAccumulator } from "./continual/knowledge";
export type { KnowledgeEntry } from "./continual/knowledge";

// Meta-Learning (v5.6.0)
export { MetaSystem } from "./meta";
export { MetaLearner } from "./meta/learner";
export type { TaskBatch, MetaParameters, MetaTrainResult } from "./meta/learner";
export { FastAdapter } from "./meta/adapter";
export type { AdaptationResult } from "./meta/adapter";
export { TaskAgnosticLearner } from "./meta/agnostic";
export type { TaskAgnosticModel } from "./meta/agnostic";

// Self-Evolution (v5.7.0)
export { EvolutionSystem } from "./evolution";
export { SelfEvolver } from "./evolution/evolver";
export type { EvolutionProposal } from "./evolution/evolver";
export { StrategyOptimizer } from "./evolution/optimizer";
export type { StrategyConfig, OptimizationResult } from "./evolution/optimizer";
export { CapabilityExpander } from "./evolution/expander";
export type { CapabilityGap, ExpansionProposal } from "./evolution/expander";

// Multi-Task Learning (v5.8.0)
export { MultiTaskSystem } from "./multitask";
export { MultiTaskLearner } from "./multitask/learner";
export type { TaskConfig, MultiTaskResult } from "./multitask/learner";
export { KnowledgeTransfer } from "./multitask/transfer";
export type { TransferPlan } from "./multitask/transfer";
export { TaskRelation } from "./multitask/relation";
export type { TaskRelationship, TaskGraph } from "./multitask/relation";
