/** claw-rl muse helper */
export function clamp(value: number, min: number, max: number): number { return Math.max(min, Math.min(max, value)); }
export function normalize(values: number[]): number[] { const sum = values.reduce((s, v) => s + v, 0); return sum > 0 ? values.map((v) => v / sum) : values.map(() => 1 / values.length); }
