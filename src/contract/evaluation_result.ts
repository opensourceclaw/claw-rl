/**
 * claw-eva v2.7.0 — family evaluation-result contract (P3-3.1; design APPROVED
 * 2026-09-20, inbox-design-review/review-v270-design-APPROVED.md).
 *
 * eva is the contract OWNER (Peter ruling `5aee4761` — no standalone
 * claw-contracts repo). rl/cog adopt via **vendored copies + drift locks**, so
 * this module is deliberately SELF-CONTAINED: zero imports (structural
 * `*Like` inputs accept the respective repos' real shapes by structural
 * typing). Copy this file verbatim when vendoring.
 *
 * Discipline (design §2–§4 — load-bearing, do not weaken):
 *  - `native` is the lossless payload: the input object survives verbatim
 *    (every input field MUST be findable in native — `input ⊆ native`).
 *  - No fabrication: cog's verdict is caller-supplied (no invented threshold —
 *    `meta_d_prime.ts` has no pass/fail boundary and the family registers none);
 *    rl's `totalReward` is NOT normalized (no 0..1 bound — it stays in native).
 *  - Mappers are PURE (no I/O, no clock, no randomness) — the fixture/schema
 *    locks rely on input→output determinism.
 *  - `partial` (eva: partial success WITH evidence) and `neutral` (rl: verdict-
 *    neutral / no signal) are distinct semantics — never conflated.
 */

/** Canonical family verdict (superset of the three dialects). */
export type CanonicalVerdict = "pass" | "fail" | "partial" | "neutral";

/** Schema/type interlock constant (asserted equal to the schema's `version`). */
export const EVALUATION_RESULT_SCHEMA_VERSION = "1.0.0";

export interface EvaluationResult {
  schemaVersion: "1.0.0";
  /** Producing component (the dialect this result came from). */
  source: "eva" | "rl" | "cog";
  /** Canonical verdict (mapping table: design §3 / docs/evaluation-contract.md). */
  verdict: CanonicalVerdict;
  /** Raw verdict kept verbatim (e.g. "good"/"bad"/"pass") — zero information loss. */
  sourceVerdict?: string;
  /** 0..1 normalized primary score (present when the source has a bounded one). */
  score?: number;
  /** 0..1 confidence / calibration face (present when a confidence source exists). */
  confidence?: number;
  /** Sample size (present when a structural count source exists). */
  sampleSize?: number;
  /** Attribution (eva failureCategory/failureReason drop-in). */
  attribution?: { category?: string; reason?: string };
  /** Hash reference (family `reportHash:` style); omitted when absent. */
  evidenceRef?: string;
  /**
   * Lossless payload: the raw result kept verbatim. The contract may evolve;
   * native remains the retrospective ground truth for every consumer.
   */
  native: Record<string, unknown>;
}

// ── Structural input faces (self-contained: vendor this file as-is) ─────────

/** Structural face of claw-eva's own `JudgementResult` (models.ts). */
export interface JudgementResultLike {
  verdict: "pass" | "fail" | "partial";
  outcomeScore: number;
  trajectoryScore: number;
  failureCategory?: string;
  failureReason?: string;
  details: string[];
  structuralRisk?: unknown;
}

/** Structural face of claw-rl's `PRMResult` (src/learning/prm.ts). */
export interface PrmResultLike {
  totalReward: number;
  steps: Array<{ step: number; action: string; observation: string; reward: number }>;
  discountFactor: number;
  finalVerdict: "good" | "neutral" | "bad";
}

/** Structural face of claw-cog's `MetaDResult` (src/assessment/meta_d_prime.ts). */
export interface MetaDResultLike {
  metaDPrime: number;
  efficiency: number;
  type1Accuracy: number;
  type2Accuracy: number;
  meanConfCorrect?: number;
  stdPooled?: number;
}

// ── Mappers (pure) ──────────────────────────────────────────────────────────

/** eva dialect → canonical: same-name verdicts drop in; attribution by presence. */
export function toEvaluationResult(result: JudgementResultLike): EvaluationResult {
  const attribution =
    result.failureCategory !== undefined || result.failureReason !== undefined
      ? {
          ...(result.failureCategory !== undefined ? { category: result.failureCategory } : {}),
          ...(result.failureReason !== undefined ? { reason: result.failureReason } : {}),
        }
      : undefined;
  return {
    schemaVersion: EVALUATION_RESULT_SCHEMA_VERSION,
    source: "eva",
    verdict: result.verdict,
    sourceVerdict: result.verdict,
    score: result.outcomeScore,
    ...(attribution !== undefined ? { attribution } : {}),
    native: { ...result },
  };
}

/** rl dialect → canonical: good→pass / neutral→neutral / bad→fail. */
const RL_VERDICT_MAP: Record<PrmResultLike["finalVerdict"], CanonicalVerdict> = {
  good: "pass",
  neutral: "neutral",
  bad: "fail",
};

export function toEvaluationResultFromRl(result: PrmResultLike): EvaluationResult {
  return {
    schemaVersion: EVALUATION_RESULT_SCHEMA_VERSION,
    source: "rl",
    verdict: RL_VERDICT_MAP[result.finalVerdict],
    sourceVerdict: result.finalVerdict,
    // score intentionally omitted: totalReward is a discounted cumulative reward
    // with no 0..1 bound — normalizing it would invent a mapping (design §4).
    sampleSize: result.steps.length,
    native: { ...result },
  };
}

/**
 * cog dialect → canonical. `opts.verdict` is REQUIRED with no default: cog
 * measures calibration quality (`MetaDResult`), it never yields a verdict —
 * the consuming host owns that call (design §3 ruling; no invented thresholds).
 */
export function toEvaluationResultFromCog(
  result: MetaDResultLike,
  opts: { verdict: CanonicalVerdict; sourceVerdict?: string }
): EvaluationResult {
  return {
    schemaVersion: EVALUATION_RESULT_SCHEMA_VERSION,
    source: "cog",
    verdict: opts.verdict,
    ...(opts.sourceVerdict !== undefined ? { sourceVerdict: opts.sourceVerdict } : {}),
    score: result.type2Accuracy, // the only 0..1-bounded primary metric (design §2.2)
    ...(result.meanConfCorrect !== undefined ? { confidence: result.meanConfCorrect } : {}),
    native: { ...result },
  };
}
