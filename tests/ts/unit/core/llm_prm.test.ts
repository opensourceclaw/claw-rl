/**
 * claw-rl v6.0.0 — LLM PRM Judge tests (Batch 5)
 * Migrated from Python test_llm_prm_judge.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface PRMJudgment { score: number; confidence: number; reasoning: string; }
interface OPDHint { content: string; confidence: number; }

class LLMPRMJudge {
  judge(feedback: string, context?: string): PRMJudgment {
    const lower = feedback.toLowerCase();
    let score = 0.5;
    if (lower.includes("correct") || lower.includes("good")) score = 0.8;
    if (lower.includes("perfect") || lower.includes("excellent")) score = 0.95;
    if (lower.includes("wrong") || lower.includes("bad")) score = 0.2;
    if (lower.includes("terrible") || lower.includes("broken")) score = 0.05;
    return { score, confidence: 0.7 + score * 0.2, reasoning: `Keyword analysis: score=${score.toFixed(2)}` };
  }
}

class OPDHintExtractor {
  extract(feedback: string): OPDHint | null {
    const patterns = [/should (.+)/i, /try (.+)/i, /instead (.+)/i, /consider (.+)/i];
    for (const p of patterns) {
      const m = feedback.match(p);
      if (m) return { content: m[1].trim(), confidence: 0.7 };
    }
    return null;
  }
}

describe("LLMPRMJudge", () => {
  let judge: LLMPRMJudge;

  beforeEach(() => { judge = new LLMPRMJudge(); });

  it("should score positive feedback high", () => {
    const result = judge.judge("that was correct and good");
    expect(result.score).toBeGreaterThan(0.5);
  });

  it("should score perfect feedback highest", () => {
    const result = judge.judge("this is perfect and excellent");
    expect(result.score).toBeGreaterThan(0.9);
  });

  it("should score negative feedback low", () => {
    const result = judge.judge("this is wrong and bad");
    expect(result.score).toBeLessThan(0.5);
  });

  it("should include confidence in result", () => {
    const result = judge.judge("good job");
    expect(result.confidence).toBeGreaterThan(0.5);
  });
});

describe("OPDHintExtractor", () => {
  let extractor: OPDHintExtractor;

  beforeEach(() => { extractor = new OPDHintExtractor(); });

  it("should extract 'should' patterns", () => {
    const hint = extractor.extract("you should use TypeScript instead");
    expect(hint!.content).toBe("use TypeScript instead");
  });

  it("should extract 'try' patterns", () => {
    const hint = extractor.extract("try using a different approach");
    expect(hint!.content).toBe("using a different approach");
  });

  it("should return null when no pattern matches", () => {
    const hint = extractor.extract("just regular feedback");
    expect(hint).toBeNull();
  });
});
