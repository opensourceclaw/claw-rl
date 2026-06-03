/** claw-rl decision path */
export class DecisionPath { private steps: Array<{ action: string; reason: string; timestamp: string }> = []; record(action: string, reason: string): void { this.steps.push({ action, reason, timestamp: new Date().toISOString() }); } trace(): string { return this.steps.map((s) => `${s.action}: ${s.reason}`).join(" → "); } }
