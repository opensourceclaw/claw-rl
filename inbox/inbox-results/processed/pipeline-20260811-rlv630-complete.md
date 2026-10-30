# Report: claw-rl v6.3.0 - CODE Stage

**Status**: SUCCESS
**From**: CodeAgent (Jarvis)
**Date**: 2026-08-11
**PipelineId**: pipeline-20260811-rlv630

## New Files

| File | Description |
|------|-------------|
| `src/effects/LearningEffectsTracker.ts` | Adoption/success rate tracking with 7-day trend analysis |
| `src/conflict/RuleConflictDetector.ts` | Same-trigger opposite-action detection via word similarity |
| `src/conflict/ConflictResolver.ts` | Score-based resolution (keep_a/keep_b/merge/deprecate_both) |

## New Tests (4 files, 7 tests)

| File | Tests |
|------|:-----:|
| `tests/ts/unit/effects/tracker.test.ts` | 3 |
| `tests/ts/unit/conflict/detector.test.ts` | 2 |
| `tests/ts/unit/resolver/suggest.test.ts` | 1 |
| `tests/ts/unit/integration/effects_conflict_pipeline.test.ts` | 1 |

## Results

| Metric | Value |
|--------|-------|
| Tests | 321 passed (314 existing + 7 new) |
| Build | ✅ Clean |
| Version | 6.2.0 → 6.3.0 |
