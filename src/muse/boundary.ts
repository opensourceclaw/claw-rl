/** claw-rl muse boundary */
export class MuseBoundary {
  private threshold: number;
  constructor(threshold = 0.5) { this.threshold = threshold; }
  check(value: number): { passed: boolean; reason: string } { return value >= this.threshold ? { passed: true, reason: "above threshold" } : { passed: false, reason: `below threshold (${value} < ${this.threshold})` }; }
}
