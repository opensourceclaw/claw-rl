/** claw-rl values value learner */
export class ValueLearner { private preferences = new Map<string, number>(); learn(context: string, reward: number): void { const current = this.preferences.get(context) ?? 0.5; this.preferences.set(context, current + 0.1 * (reward - current)); } preference(context: string): number { return this.preferences.get(context) ?? 0.5; } }
