/** claw-rl consolidation strategy */
export class ConsolidationStrategy { private threshold: number; constructor(threshold = 0.7) { this.threshold = threshold; } shouldConsolidate(similarity: number, count: number): boolean { return similarity >= this.threshold && count >= 2; } }
