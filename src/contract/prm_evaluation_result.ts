/**
 * claw-rl adapter — PRMResult → canonical EvaluationResult (P3-3.2, eva v2.7.0).
 *
 * Call form for this repo: a typed wrapper around the vendored mapper
 * (`toEvaluationResultFromRl`), pinned to claw-rl's real `PRMResult`. Zero new
 * decision semantics — good→pass / neutral→neutral / bad→fail, `score` omitted
 * (totalReward is unbounded, never normalized) and `sampleSize = steps.length`
 * all live in the vendored module (claw-eva `docs/evaluation-contract.md` §5).
 */
import type { PRMResult } from "../learning/prm";
import {
  toEvaluationResultFromRl,
  type EvaluationResult,
  type PrmResultLike,
} from "./evaluation_result";

export function prmResultToEvaluationResult(result: PRMResult): EvaluationResult {
  // Compile-time drift lock (src is tsc-covered): the real PRMResult must stay
  // structurally compatible with the vendored input face.
  const like: PrmResultLike = result;
  return toEvaluationResultFromRl(like);
}
