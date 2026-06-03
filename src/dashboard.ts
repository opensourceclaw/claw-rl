/** claw-rl dashboard */
export class Dashboard { private metrics: Record<string, number> = {}; update(key: string, value: number): void { this.metrics[key] = value; } render(): string { return Object.entries(this.metrics).map(([k, v]) => `${k}: ${v}`).join("\n"); } }
