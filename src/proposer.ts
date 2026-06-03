/** claw-rl proposer */ export class Proposer {
  propose(context: string, candidates: string[]): { selected: string; confidence: number } {
    const best = candidates[0] ?? "default";
    return { selected: best, confidence: candidates.length > 0 ? 0.7 : 0.3 };
  }
}
