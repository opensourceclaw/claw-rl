/** claw-rl learning: optimizer, experience_replay V2, config */
export class LearningOptimizer { step(params: number[], grads: number[], lr = 0.01): number[] { return params.map((p, i) => p - lr * (grads[i] ?? 0)); } }
export class ExperienceReplayV2 { private buffer: Array<Record<string, unknown>> = []; push(exp: Record<string, unknown>): void { this.buffer.push(exp); if (this.buffer.length > 10000) this.buffer.shift(); } sample(n: number) { return [...this.buffer].sort(() => Math.random() - 0.5).slice(0, Math.min(n, this.buffer.length)); } }
