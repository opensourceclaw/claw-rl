/**
 * P3-3.2 — `EvaluationResult` vendored adoption (claw-eva v2.7.0), triple lock:
 *  1. constant interlock — vendored EVALUATION_RESULT_SCHEMA_VERSION === "1.0.0"
 *  2. fixture value lock — real PRMResult (via ProcessRewardModel) → contract shape
 *  3. drift lock         — interface-shape assertions (output key surface, verdict
 *                          union); eva-side values are embedded, no cross-repo import
 * Plus: adapter ≡ vendored mapper (pure forwarding, zero added decision semantics).
 */
import { describe, it, expect } from "vitest";
import { ProcessRewardModel, type PRMResult } from "../../../../src/learning/prm";
import {
  EVALUATION_RESULT_SCHEMA_VERSION,
  toEvaluationResultFromRl,
  type CanonicalVerdict,
  type EvaluationResult,
} from "../../../../src/contract/evaluation_result";
import { prmResultToEvaluationResult } from "../../../../src/contract/prm_evaluation_result";

const model = new ProcessRewardModel();
const step = (immediateReward: number) => ({
  action: `act-${immediateReward}`,
  observation: immediateReward > 0 ? "success" : "failed",
  immediateReward,
});

const goodResult: PRMResult = model.evaluate([step(1), step(1)]);
const badResult: PRMResult = model.evaluate([step(-1), step(-1)]);
const neutralResult: PRMResult = model.evaluate([step(1)]);
const emptyResult: PRMResult = model.evaluate([]);

const allResults = [goodResult, badResult, neutralResult, emptyResult];

describe("lock 1: schema-version constant interlock", () => {
  it("vendored constant equals the eva-side value (claw-eva v2.7.0; embedded, no cross-repo import)", () => {
    expect(EVALUATION_RESULT_SCHEMA_VERSION).toBe("1.0.0");
  });

  it("every mapped result carries the interlocked version", () => {
    for (const prm of allResults) {
      expect(toEvaluationResultFromRl(prm).schemaVersion).toBe("1.0.0");
    }
  });
});

describe("lock 2: fixture value lock — real PRMResult → contract shape", () => {
  it("maps good→pass / neutral→neutral / bad→fail, preserving the source verdict", () => {
    expect(goodResult.finalVerdict).toBe("good");
    expect(toEvaluationResultFromRl(goodResult).verdict).toBe("pass");
    expect(toEvaluationResultFromRl(neutralResult).verdict).toBe("neutral");
    expect(toEvaluationResultFromRl(badResult).verdict).toBe("fail");
    for (const prm of allResults) {
      expect(toEvaluationResultFromRl(prm).sourceVerdict).toBe(prm.finalVerdict);
      expect(toEvaluationResultFromRl(prm).source).toBe("rl");
    }
  });

  it("omits score — totalReward is unbounded and is never normalized", () => {
    for (const prm of allResults) {
      expect("score" in toEvaluationResultFromRl(prm)).toBe(false);
    }
  });

  it("carries sampleSize = steps.length (0 for an empty run)", () => {
    for (const prm of allResults) {
      expect(toEvaluationResultFromRl(prm).sampleSize).toBe(prm.steps.length);
    }
    expect(toEvaluationResultFromRl(emptyResult).sampleSize).toBe(0);
  });

  it("keeps native lossless — the raw PRMResult survives verbatim", () => {
    for (const prm of allResults) {
      expect(toEvaluationResultFromRl(prm).native).toEqual(prm);
    }
  });
});

describe("lock 3: drift lock — interface shape (embedded eva-side expectations)", () => {
  it("rl path emits exactly the canonical key surface (no score/confidence/attribution/evidenceRef)", () => {
    for (const prm of allResults) {
      expect(Object.keys(toEvaluationResultFromRl(prm)).sort()).toEqual([
        "native",
        "sampleSize",
        "schemaVersion",
        "source",
        "sourceVerdict",
        "verdict",
      ]);
    }
  });

  it("verdict stays within the canonical union; rl never emits partial (partial = evidence, neutral = no signal)", () => {
    const canonical: CanonicalVerdict[] = ["pass", "fail", "partial", "neutral"];
    for (const prm of allResults) {
      const out = toEvaluationResultFromRl(prm);
      expect(canonical).toContain(out.verdict);
      expect(out.verdict).not.toBe("partial");
    }
  });

  it("adapter is pure forwarding — prmResultToEvaluationResult ≡ toEvaluationResultFromRl", () => {
    for (const prm of allResults) {
      const viaAdapter: EvaluationResult = prmResultToEvaluationResult(prm);
      expect(viaAdapter).toEqual(toEvaluationResultFromRl(prm));
    }
  });
});
