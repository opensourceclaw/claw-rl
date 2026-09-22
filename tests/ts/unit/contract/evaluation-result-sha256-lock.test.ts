/**
 * Triple-party sha256 consistency lock — EvaluationResult contract (rl VENDOR side).
 *
 * The identical file is vendored byte-for-byte into three repos; each repo's test
 * embeds the SAME expected digest, so any unilateral edit turns the family red
 * in every CI (single-repo checkout, no cross-repo import):
 *   - claw-eva  src/eva/evaluation_result.ts        (owner)
 *   - claw-rl   src/contract/evaluation_result.ts   (vendored copy)
 *   - claw-cog  src/contract/evaluation_result.ts   (vendored copy)
 *
 * Upgrade procedure (five steps): devclaw/docs/contracts/VENDORED_CONTRACT_STANDARD.md §(c).
 * Ruling: Friday 2026-09-22 (T1).
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const CONTRACT_PATH = fileURLToPath(
  new URL("../../../../src/contract/evaluation_result.ts", import.meta.url)
);

// sha256 of the byte-identical contract file across eva/rl/cog.
const EXPECTED_SHA256 =
  "2337d8e64f0491344d9978550985a5446f1355d42f1058c5efccde5fb7f6dab0";

describe("EvaluationResult contract — triple-party sha256 lock (rl vendor)", () => {
  it("vendored copy bytes match the embedded family digest", () => {
    const bytes = readFileSync(CONTRACT_PATH);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(EXPECTED_SHA256);
  });

  it("lock is byte-level, not semantic — a comment edit is drift too", () => {
    const source = readFileSync(CONTRACT_PATH, "utf-8");
    expect(source).toContain("SELF-CONTAINED");
    expect(createHash("sha256").update(source).digest("hex")).toBe(EXPECTED_SHA256);
  });
});
