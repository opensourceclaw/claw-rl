/** claw-rl pareto scorer */
export class ParetoScorer { score(points: Array<{ value: number; cost: number }>): Array<{ value: number; cost: number; score: number }> { const maxV = Math.max(...points.map((p) => p.value), 1); const maxC = Math.max(...points.map((p) => p.cost), 1); return points.map((p) => ({ ...p, score: Math.round((p.value / maxV - p.cost / maxC) * 100) / 100 })); } }
