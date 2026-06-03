/** claw-rl learning value function */
export class ValueFunction { private values = new Map<string, number>(); estimate(state: string): number { return this.values.get(state) ?? 0; } update(state: string, target: number, alpha = 0.1): void { const current = this.estimate(state); this.values.set(state, current + alpha * (target - current)); } }
