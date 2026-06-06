/**
 * MemoryStrategySelector — RL-driven memory recall strategy selection.
 *
 * Uses claw-rl's online learning to select optimal memory strategies
 * for claw-ctx context assembly, based on:
 * - Token budget (remaining context window)
 * - Topic drift (0-1, from claw-ctx DriftDetector)
 * - Task complexity (simple/medium/complex)
 * - Session length (message count)
 *
 * v1.0.0 — Initial implementation for three-project coordination.
 */
export type MemoryStrategy = "aggressive_recall" | "selective_recall" | "minimal_context" | "drift_adaptive";
export interface StrategyContext {
    tokenBudget: number;
    currentDrift: number;
    taskComplexity: "simple" | "medium" | "complex";
    sessionLength: number;
}
export interface StrategyResult {
    strategy: MemoryStrategy;
    confidence: number;
    topK: number;
    budgetAllocation: number;
    reasoning: string;
}
interface StrategyStats {
    count: number;
    wins: number;
    avgReward: number;
}
export declare class MemoryStrategySelector {
    private stats;
    private history;
    private decayFactor;
    private explorationRate;
    select(context: StrategyContext): StrategyResult;
    private evaluateStrategies;
    private evaluateAggressiveRecall;
    private evaluateSelectiveRecall;
    private evaluateMinimalContext;
    private evaluateDriftAdaptive;
    /** Record feedback from a strategy selection for RL learning. */
    recordFeedback(strategy: MemoryStrategy, reward: number): void;
    getStats(): Record<string, StrategyStats>;
    reset(): void;
}
export {};
