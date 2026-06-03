/** claw-rl consolidation: lora, injection, training, offline */
export class LoRAUpdater { update(weights: number[], lora: number[], alpha = 0.5): number[] { return weights.map((w, i) => w + alpha * (lora[i] ?? 0)); } }
export class InjectionDetector { detect(input: string): boolean { return /<\/?script|eval\s*\(|__proto__/i.test(input); } }
export class TrainingDataGenerator { generate(examples: string[], labels: number[]): Array<{ input: string; label: number }> { return examples.map((e, i) => ({ input: e, label: labels[i] ?? 0 })); } }
export class OfflinePipeline { private steps: Array<() => Promise<void>> = []; add(step: () => Promise<void>): void { this.steps.push(step); } async run(): Promise<void> { for (const s of this.steps) await s(); } }
