"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryStrategySelector = void 0;
class MemoryStrategySelector {
    stats = new Map();
    history = [];
    decayFactor = 0.95;
    explorationRate = 0.15;
    select(context) {
        const strategies = this.evaluateStrategies(context);
        // Epsilon-greedy exploration
        if (Math.random() < this.explorationRate) {
            const random = strategies[Math.floor(Math.random() * strategies.length)];
            return { ...random, reasoning: "exploration" };
        }
        // Exploitation: pick best
        const best = strategies.reduce((a, b) => a.confidence > b.confidence ? a : b);
        return { ...best, reasoning: "exploitation" };
    }
    evaluateStrategies(ctx) {
        const drift = ctx.currentDrift;
        const budgetRatio = ctx.tokenBudget / 80000;
        const complexityWeight = ctx.taskComplexity === "complex" ? 1.2 : ctx.taskComplexity === "medium" ? 1.0 : 0.8;
        return [
            this.evaluateAggressiveRecall(ctx, drift, budgetRatio, complexityWeight),
            this.evaluateSelectiveRecall(ctx, drift, budgetRatio, complexityWeight),
            this.evaluateMinimalContext(ctx, drift, budgetRatio, complexityWeight),
            this.evaluateDriftAdaptive(ctx, drift, budgetRatio, complexityWeight),
        ];
    }
    evaluateAggressiveRecall(ctx, drift, budget, cw) {
        const confidence = Math.min(1, (budget * 0.5 + (1 - drift) * 0.3 + cw * 0.2));
        const stats = this.stats.get("aggressive_recall");
        const bonus = stats ? Math.min(0.2, stats.avgReward * 0.2) : 0;
        return {
            strategy: "aggressive_recall",
            confidence: Math.min(1, confidence + bonus),
            topK: 15,
            budgetAllocation: Math.floor(ctx.tokenBudget * 0.5),
            reasoning: `High budget (${ctx.tokenBudget}) + low drift (${drift.toFixed(2)})`,
        };
    }
    evaluateSelectiveRecall(ctx, drift, budget, cw) {
        const confidence = Math.min(1, (budget * 0.3 + drift * 0.3 + cw * 0.3 + 0.1));
        const stats = this.stats.get("selective_recall");
        const bonus = stats ? Math.min(0.2, stats.avgReward * 0.2) : 0;
        return {
            strategy: "selective_recall",
            confidence: Math.min(1, confidence + bonus),
            topK: 8,
            budgetAllocation: Math.floor(ctx.tokenBudget * 0.3),
            reasoning: `Confidence-based filtering (drift: ${drift.toFixed(2)})`,
        };
    }
    evaluateMinimalContext(ctx, drift, budget, cw) {
        const confidence = Math.min(1, ((1 - budget) * 0.5 + drift * 0.3 + cw * 0.2));
        const stats = this.stats.get("minimal_context");
        const bonus = stats ? Math.min(0.2, stats.avgReward * 0.2) : 0;
        return {
            strategy: "minimal_context",
            confidence: Math.min(1, confidence + bonus),
            topK: 3,
            budgetAllocation: Math.floor(ctx.tokenBudget * 0.1),
            reasoning: `Tight budget (${ctx.tokenBudget}) strategy`,
        };
    }
    evaluateDriftAdaptive(ctx, drift, budget, cw) {
        const confidence = Math.min(1, (drift * 0.4 + budget * 0.3 + cw * 0.3));
        const stats = this.stats.get("drift_adaptive");
        const bonus = stats ? Math.min(0.2, stats.avgReward * 0.2) : 0;
        return {
            strategy: "drift_adaptive",
            confidence: Math.min(1, confidence + bonus),
            topK: drift > 0.5 ? 12 : 6,
            budgetAllocation: Math.floor(ctx.tokenBudget * (drift > 0.5 ? 0.4 : 0.2)),
            reasoning: `Drift-driven (${drift.toFixed(2)}) recall level`,
        };
    }
    /** Record feedback from a strategy selection for RL learning. */
    recordFeedback(strategy, reward) {
        let stats = this.stats.get(strategy);
        if (!stats) {
            stats = { count: 0, wins: 0, avgReward: 0 };
            this.stats.set(strategy, stats);
        }
        stats.count++;
        if (reward > 0)
            stats.wins++;
        stats.avgReward = (stats.avgReward * (stats.count - 1) + reward) / stats.count;
        // Decay exploration rate as we learn
        this.explorationRate *= this.decayFactor;
        if (this.explorationRate < 0.02)
            this.explorationRate = 0.02;
    }
    getStats() {
        return Object.fromEntries(this.stats);
    }
    reset() {
        this.stats.clear();
        this.history = [];
        this.explorationRate = 0.15;
    }
}
exports.MemoryStrategySelector = MemoryStrategySelector;
