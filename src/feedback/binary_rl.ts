/** claw-rl feedback binary RL judge */
export class BinaryRLJudge {
  judge(feedback: string): { reward: number; confidence: number } {
    const lower = feedback.toLowerCase();
    const pos = ["good","correct","great","thanks","perfect","works","nice"];
    const neg = ["bad","wrong","error","incorrect","failed","broken"];
    const p = pos.filter((w) => lower.includes(w)).length;
    const n = neg.filter((w) => lower.includes(w)).length;
    if (p > n) return { reward: 1, confidence: 0.8 };
    if (n > p) return { reward: -1, confidence: 0.8 };
    return { reward: 0, confidence: 0.5 };
  }
}
