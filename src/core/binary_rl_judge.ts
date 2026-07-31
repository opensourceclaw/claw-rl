/**
 * claw-rl v6.0.0 — Binary RL Judge
 */

export interface JudgeResult {
  confidence: number;
}

export interface BinaryRLJudge {
  judge(feedback: string, signal: string): JudgeResult;
}
