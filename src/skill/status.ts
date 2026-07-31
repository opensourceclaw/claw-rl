/**
 * claw-rl v6.0.0 — Status (TypeScript)
 * Ported from skill/scripts/status.py
 */

export interface RLStatus {
  version: string;
  totalFeedbacks: number;
  totalRules: number;
  recentRules: number;
  confidence: number;
  lastLearningAt?: string;
}

let feedbackCount = 0;
let ruleCount = 0;
let recentRuleCount = 0;
let avgConfidence = 0;
let lastLearning: string | undefined;

export function updateStatus(feedbackDelta: number, rulesDelta: number, confidence: number): void {
  feedbackCount += feedbackDelta;
  ruleCount += rulesDelta;
  recentRuleCount += rulesDelta;
  avgConfidence = avgConfidence > 0 ? (avgConfidence + confidence) / 2 : confidence;
  lastLearning = new Date().toISOString();
}

export function getStatus(): RLStatus {
  return {
    version: "6.0.0",
    totalFeedbacks: feedbackCount,
    totalRules: ruleCount,
    recentRules: recentRuleCount,
    confidence: avgConfidence,
    lastLearningAt: lastLearning,
  };
}

export function formatStatus(status: RLStatus): string {
  return [
    `📊 claw-rl v${status.version} Status:`,
    `  Total Feedbacks: ${status.totalFeedbacks}`,
    `  Total Rules: ${status.totalRules}`,
    `  Recent Rules: ${status.recentRules}`,
    `  Confidence: ${(status.confidence * 100).toFixed(1)}%`,
    status.lastLearningAt ? `  Last Learning: ${status.lastLearningAt}` : "",
  ].filter(Boolean).join("\n");
}
