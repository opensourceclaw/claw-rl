/** claw-rl consolidation scheduler */
export class ConsolidationScheduler { private lastRun = 0; private intervalMs: number; constructor(intervalMs = 300000) { this.intervalMs = intervalMs; } shouldRun(): boolean { return Date.now() - this.lastRun >= this.intervalMs; } markRun(): void { this.lastRun = Date.now(); } }
