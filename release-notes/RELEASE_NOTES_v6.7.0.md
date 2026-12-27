# Release Notes — claw-rl v6.7.0

**Date**: 2026-09-13
**Theme**: Multi-hop lag attribution over cross-run graphs, plus batch-level idempotency for the retro store.

## Summary

Regression attribution in claw-rl used to stop at a single hop: a run could be blamed, but the
chain of runs that led to it stayed implicit. v6.7.0 moves attribution onto the cross-run
dependency graph built by claw-graph v0.13.0, so a regression can be traced backwards through
predecessor runs, and the divergence point located with an explicit precheck.

## New in this version

1. **Multi-hop lag attribution** — `retro_attribution.ts`
   - New entry point **`attributeMultiHop(outcome, runContext?)`**. It walks the cross-run
     dependency graph through claw-graph's `traceRegressionPropagation`, which reaches predecessor
     runs on its default predicates; cross-run ordering follows the caller-supplied tag sequence,
     so the graph never judges run semantics itself.
   - Before locating the divergence it runs a P1–P4 precheck, and the P4 probe recognises
     run-namespaced identifiers. Only when the precheck passes does it call claw-graph's
     `locateFirstDivergence`; a root hit is reported as `firstDivergence: true`.
   - The single-hop `attribute()` entry keeps its existing behaviour byte-for-byte, so callers that
     do not opt in are unaffected; every multi-hop failure mode degrades to that single-hop path
     rather than throwing, and the main feedback loop is never blocked.
   - Suspicion scores are used **only for ordering** — the boundary is asserted in the source, and
     batch-level clamping scales proportionally with a warning rather than dropping entries.

2. **Batch-level idempotency (L2)** — `retro_store.ts`
   - Batches are tracked in a set and restored on load, so re-importing the same batch is a no-op
     beyond what the graph layer already guarantees.

3. **Cross-repo dependency**
   - Depends on `@opensourceclaw/claw-graph` `^0.13.0` for the cross-run `depends-on` chain and the
     propagation primitives. Installs are verified against the real published tarball, not a local
     link.

## Compatibility

Frozen surfaces are untouched: the derive-2d shaping, verification shaping, and the version
constant behave exactly as before. The new behaviour is additive and reachable only through the
new attribution entry points.

## Verification

- TypeScript: clean (`tsc --noEmit`).
- Tests: 604 passed / 0 failed across 67 files — the pre-existing 577 tests are unmodified
  (frozen-layer regression lock) and 27 are new.
- Registry-source reinstall: a clean `npm ci` against GitHub Packages resolves the real
  `claw-graph` 0.13.0 tarball, and the full suite is green after that reinstall — the CI install
  path is verified locally rather than assumed.

---
