/**
 * claw-rl v6.0.0 — Collect Feedback (TypeScript)
 * Ported from skill/scripts/collect_feedback.py
 */

import type { BinaryRLJudge } from "../core/binary_rl_judge.js";
import type { OPDHintExtractor } from "../core/opd_hint_extractor.js";
import type { LearningLoop } from "../core/learning_loop.js";

export interface FeedbackResult {
  signal: string;
  confidence: number;
  hint?: string;
}

export async function collectFeedback(
  feedback: string,
  options: {
    negative?: boolean;
    action?: string;
    workspace?: string;
  },
  judge: BinaryRLJudge,
  extractor: OPDHintExtractor,
  learningLoop: LearningLoop
): Promise<FeedbackResult> {
  const signal = options.negative ? "negative" : "positive";
  const result = judge.judge(feedback, signal);
  let hint: string | undefined;

  if (options.negative) {
    const extracted = extractor.extract(feedback);
    if (extracted?.content) hint = extracted.content;
  }

  await learningLoop.queueFeedback(feedback, signal, options.action ?? "general");
  return { signal, confidence: result.confidence, hint };
}
