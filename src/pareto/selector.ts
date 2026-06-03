/** claw-rl pareto selector */
export class ParetoSelector { select<T extends { score: number }>(items: T[], topK = 5): T[] { return [...items].sort((a, b) => b.score - a.score).slice(0, topK); } }
