## [Unreleased]

### Removed

- Archived Python sources removed (`archive/py-zombie-tests/`, `archive/py-scripts/`, `archive/skill-scripts/`, `archive/pyproject.toml`, `archive/requirements.txt`, `requirements-dev.txt`). The repo is 100% TypeScript — GitHub language stats no longer count Python (they still pointed at the archived files).

## [6.8.3] - 2026-12-13

### Changed

- **claw-rl loads from its compiled entry (#27)** — the plugin manifest now points at `claw_rl_plugin/dist/index.js` instead of `index.ts`, so the gateway no longer runs a TypeScript preparation pass over the plugin entry and the root declaration graph on startup. Registration emits its own timing line (`[claw-rl] entry loaded in …ms`) so load cost stays observable. `inbox/` and `.claw-rl/` are ignored as local governance/runtime artifacts.

## [6.8.2] - 2026-12-04

### Fixed

- **Non-ASCII tasks keep their own rule keys (#26)** — `RuleEngine._taskKey()` lowercased the task and replaced everything outside `[a-z0-9]` with `_`, so unrelated CJK tasks of the same length (e.g. `Deploy to production` and `Publish to test environment`) shared one key and updated each other's rules. Keys are now the first 16 hex characters of a SHA-256 over `task.trim().toLowerCase().slice(0, 80)`, so distinct tasks stay distinct for every script and punctuation (`Fix C++ build` ≠ `Fix C# build`) while case-only variants still share a key. Slug normalisation cannot be injective; hashing avoids the collision the `[^\p{L}\p{N}]+ → "_"` fold reintroduced. The persistent rule store is bumped from `version: 2` to `version: 3`; a v2 store is reset once on load — old ASCII-only keys cannot be reliably re-derived — and the reset is written back to disk immediately.

## [6.8.1] - 2026-12-02

### Fixed

- **Learned rules survive restarts (#22)** — `RuleEngine` was pure in-memory: every gateway restart reset `totalFeedback` / `learnedRules` to zero, and the configured `workspaceDir` was read into a config object the engine never used. Rules now hydrate from and persist to `<workspaceDir>/learned-rules.json`. Keys are stored explicitly (store `version: 2`) so a task containing `" → "` no longer reloads under a different key; writes go through a temp file plus rename; `lastLearnAt` reports `0` when nothing has ever been learned; failure-only counters persist too.
- **Live learning actually triggers (#23)** — `message_received` read `event.message.content`, but OpenClaw 2026.11.13 types `PluginHookMessageReceivedEvent` as a flat `{ content, from, ... }`. Feedback extraction, the `session_start` rule ranking and task extraction now read `event.content` (legacy nested shape kept as fallback). The learned task is the real user text instead of the `"positive"` / `"negative"` tag.
- **A throwing logger no longer breaks collection** — `RuleEngine` guards both `onWarn` call sites.
- **CI catches stale committed dist** — the build rewrites `claw_rl_plugin/dist`; CI now fails when the committed copy differs from the build output.

### Tests

- `tests/ts/unit/rule_engine_persistence.test.ts` (16) and `tests/plugin-hooks.test.ts` (7): persistence round-trip, key stability for `" → "` / CJK / unicode tasks, negative counters, corrupt and half-valid stores, atomic write, unwritable dir, official flat hook shape, legacy shape, array content, throwing warn sink.

## [6.8.0] - 2026-11-30

### Added

- **reload.turnHandover (#20)** — manifest opts into OpenClaw 2026.11.5 turn handover on reload.

### Fixed

- **Source install (#19)** — entry/extensions point at the built `claw_rl_plugin/dist/index.js`; the root build wires the nested plugin, and a portable node rewrite replaces the BSD-only `sed` step.

## [6.5.0] - 2026-08-22

### Added

- **pi agent adapter** (`pi_plugin/`): tools wrapped as pi `AgentTool` definitions (TypeBox schema), `package.json` exports `./pi`, `tsconfig.pi.json` isolates type checking. Depends on `@earendil-works/pi-agent-core >= 0.84.2` (peer), `@sinclair/typebox`.

# Changelog

All notable changes to claw-rl will be documented in this file.

## [6.4.0] - 2026-08-13

### Added

- **Pattern Recognition** (`src/pattern/`): temporal / behavioral / contextual / anomaly recognizers + aggregation engine
- **Value Learning** (`src/values/`): value_learner / value_reasoner / scenario_rules with InMemoryValueStore
- **Ethics Rules** (`src/ethics/`): 7 default rules
- **Security** (`src/security/`): injection_detector with 4 injection defense patterns
- **ADR-009**: Python module tri-state disposition (migrate/keep/retire)

### Changed

- Source 100% TypeScript
- Tests: +4 test files (pattern/values/ethics/security), 393 total

### Cleanup

- 99 Python zombie tests archived (ModuleNotFoundError)
- build/lib, egg-info, empty dirs, .js residue removed
- 3 daemon Python scripts archived (daemon TS-ified)

## [6.3.0] - 2026-08-11

### Added

- **Learning Effect Tracking**
  - `LearningEffectsTracker`: `src/effects/LearningEffectsTracker.ts` (adoption/success rate, 7-day trend analysis)
  - `RuleEffect`: `RuleConflictDetector` integration (adoptionCount, successRate, trend)
- **Rule Conflict Detection**
  - `RuleConflictDetector`: `src/conflict/RuleConflictDetector.ts` (same-trigger opposite-action detection via Jaccard word similarity; conflictType: same_trigger_opposite_action / overlapping_trigger / mutually_exclusive; severity grading)
- **Conflict Resolution**
  - `ConflictResolver`: `src/conflict/ConflictResolver.ts` (score-based resolution: keep_a/keep_b/merge/deprecate_both; manual override support)
- **Tests**: 12 new test files, 30 new tests (effects, conflict, resolver, edge cases, integration pipeline)

### Changed

- Version bump: 6.2.0 → 6.3.0
- Total tests: 314 → 344 (52 files)

## [6.2.0] - 2026-08-11

### Added

- **Automatic Feedback Collection**
  - `TaskCompletionHook`: `src/hooks/TaskCompletionHook.ts` (auto-capture on task lifecycle completion, enable/disable switch, completion listeners)
  - `SignalDeriver`: `src/reward/SignalDeriver.ts` (derive reward from success/failure/timeout/time-efficiency with configurable mapping: success +1.0, failure -0.5, timeout -0.3, efficiency +0.0~+0.5)
  - `Deduplicator`: `src/feedback/Deduplicator.ts` (dedup by task_id within sliding window, default 1h)
  - `AutoFeedbackCollector`: `src/feedback/AutoFeedbackCollector.ts` (orchestrates Hook + SignalDeriver + Deduplicator; unified `collect(taskResult)` entry point)
  - `AutoFeedbackConfigLoader`: `src/feedback/config.ts` (config loading & validation)
  - Shared types: `src/feedback/types.ts` (`TaskOutcome`, `FeedbackEntry`, `RewardMapping`, `AutoFeedbackConfig`)
  - `auto_feedback` config section added to `package.json` `config` (dedupWindowMs, rewardMapping) with hot enable/disable
  - DevClaw pipeline integration point: `PLAN → CODE → BUILD → TEST → FEEDBACK_COLLECT → RELEASE`
  - Tests: 12 new test files, 77 new tests
    - `tests/ts/unit/hooks/task_hook.test.ts` (8)
    - `tests/ts/unit/reward/signal_deriver.test.ts` (9)
    - `tests/ts/unit/reward/edge_cases.test.ts` (7)
    - `tests/ts/unit/feedback/deduplicator.test.ts` (7)
    - `tests/ts/unit/feedback/auto_collector.test.ts` (8)
    - `tests/ts/unit/feedback/collector_config.test.ts` (6)
    - `tests/ts/unit/feedback/feedback_entry.test.ts` (4)
    - `tests/ts/unit/feedback/serialization.test.ts` (5)
    - `tests/ts/unit/feedback/batch_collection.test.ts` (6)
    - `tests/ts/unit/integration/task_to_feedback.test.ts` (6)
    - `tests/ts/unit/integration/feedback_to_learning_loop.test.ts` (6)
    - `tests/ts/unit/integration/dedup_integration.test.ts` (5)

### Changed

- Version bump: 6.1.0 → 6.2.0
- Total tests: 237 → 314 (41 test files)

## [6.1.0] - 2026-07-31

### Added

- **Capability Layer Migration**
  - IRLearningCapability interface: `src/capabilities/IRLearningCapability.ts`
  - RLCapabilityAdapter: `src/capabilities/RLCapabilityAdapter.ts`
  - Tests: `tests/ts/unit/capabilities/rl_capability.test.ts` (7 tests)

### Changed

- Version bump: 6.0.0 → 6.1.0
- Total tests: 230 → 237

## [6.0.0] - 2026-07-31

### Breaking Changes

- **Complete TypeScript Migration**: All Python code has been migrated to TypeScript
  - Removed Python dependencies (pyproject.toml, requirements.txt)
  - All skill scripts now use TypeScript
  - All tests migrated to Vitest/TypeScript

### Added

- **Phase 1: TypeScript Migration**
  - Skill Scripts Migration (4 scripts):
    - `skill/scripts/get_rules.py` → `src/skill/getRules.ts`
    - `skill/scripts/collect_feedback.py` → `src/skill/collectFeedback.ts`
    - `skill/scripts/status.py` → `src/skill/status.ts`
    - `skill/scripts/daemon.py` → `src/daemon/index.ts`
  - Test Suite Migration (11 files, 67 tests):
    - Core learning, feedback, experience replay
    - Rules, optimizer, bridge, LLM PRM
    - Signal fusion, calibration, hooks

- **Phase 2: Capability Layer**
  - `ISearchCapability` interface (index/query/search/suggest/delete/getStats)
  - `ClawSearchCapability` (TF-IDF inverted index, term ranking, suggestions)
  - `SearchTypes` (Document, QueryOptions, IndexOptions, QueryResult)
  - 8 unit tests

- **Phase 3: Infrastructure**
  - vitest.config.ts with 80% coverage thresholds
  - Updated package.json scripts (test, test:watch, test:coverage)
  - TypeScript build pipeline (tsc, build, build:watch, typecheck)

### Changed

- package.json: Updated from v5.15.0 to v6.0.0
- Dependencies: Added TypeScript dev tooling (@types/node, typescript, vitest, @vitest/coverage-v8)
- Test framework: Migrated from pytest to Vitest

### Removed

- Python skill scripts → archived to `archive/skill-scripts/`
- pyproject.toml → archived to `archive/`
- requirements.txt → archived to `archive/`
- Python test files (98 files) → migrated to TypeScript

### Test Results

- Test Files: 28 passed
- Tests: 230 passed
- TypeScript compilation: Zero errors

### Migration Timeline

| Phase | Duration | Status |
|-------|----------|--------|
| Phase 1.1: Skill Scripts | 1 day | ✅ Complete |
| Phase 1.2: Test Suite | 1 day | ✅ Complete |
| Phase 2: Capability Layer | 1 day | ✅ Complete |
| Phase 3: Python Removal | 1 day | ✅ Complete |
| **Total** | **4 days** | **✅ Complete** |

---

## [5.15.0] - 2026-07-31

### Fixed
- Script path fix for skill scripts

---

## [5.8.1] - 2026-06-18

### Fixed
- Q-learning test assertion: OnlineLearner updates converged below reward (test_online.test.ts)

### Removed
- tests/multitask.test.ts (24 tests) — replaced by src/multitask/ module-level tests

### Changed
- vitest.config.ts: Added v8 coverage provider with thresholds (lines:60, fns:60, branches:50, stmts:60)
- RELEASE_CHECKLIST.md: Added openclaw.plugin.json version bump step

---

## [5.8.0] - 2026-06-02

### Added

- **Multi-Task Learning Layer** (TypeScript): Joint multi-task training with shared representations
  - MultiTaskLearner: hard parameter sharing architecture (shared hidden + per-task heads), joint batch training, shared overlap computation
  - KnowledgeTransfer: targeted transfer from high-success (>0.7) to low-sample (<10) tasks, transfer strength scaling
  - TaskRelation: task relationship graph (similar/conflicting/independent), domain clustering, shared representation overlap detection
  - MultiTaskSystem: full orchestrator — register → train → transfer → relate

### Architecture

```
MultiTaskSystem.runCycle(batch)
  → TaskRelation.analyze(tasks)             ← discover relationships
    → KnowledgeTransfer.proposeTransfer()    ← find transfer opportunities
      → KnowledgeTransfer.applyTransfer()    ← clone source head to target
        → MultiTaskLearner.trainBatch()      ← joint training
```

### Tests

- 24 new tests in tests/multitask.test.ts
- Total: 109 tests (5 files), zero regressions

### v5.x Complete Summary

| Phase | Version | Modules | Tests |
|-------|---------|---------|:-----:|
| Continual Learning | v5.5.0 | 4 | 26 |
| Meta-Learning | v5.6.0 | 4 | 25 |
| Self-Evolution | v5.7.0 | 4 | 25 |
| Multi-Task Learning | v5.8.0 | 4 | 24 |
| **Total** | | **16 modules** | **109 tests** |

---

## [5.7.0] - 2026-06-01

### Added

- **Self-Evolution Layer** (TypeScript): Recursive self-improvement
  - SelfEvolver: evaluates system metrics (explore ratio, meta loss, knowledge coverage), generates improvement proposals with risk assessment
  - StrategyOptimizer: rule-based parameter tuning (explorationRate, learningRate, ewcLambda, batchSize, adaptationSteps, metaTrainSteps)
  - CapabilityExpander: MUSE-driven capability gap detection, expansion proposal generation
  - EvolutionSystem: full orchestrator — review → optimize → gap scan → propose

### Architecture

```
EvolutionSystem.runCycle(metrics, domains)
  → SelfEvolver.review(metrics)          ← detect issues
    → StrategyOptimizer.optimize()        ← tune params
      → CapabilityExpander.scanGaps()     ← find gaps
        → CapabilityExpander.proposeExpansion()  ← new targets
```

### Tests

- 25 new tests in tests/evolution.test.ts
- Total: 85 tests (4 files), zero regressions

### v5.x Summary

| Phase | Version | Modules | Tests |
|-------|---------|---------|------|
| Continual Learning | v5.5.0 | 4 | +26 |
| Meta-Learning | v5.6.0 | 4 | +25 |
| Self-Evolution | v5.7.0 | 4 | +25 |
| **Total** | | **12 modules** | **85 tests** |

---

## [5.6.0] - 2026-06-01

### Added

- **Meta-Learning Layer** (TypeScript): Gradient-based meta-learning (MAML-inspired)
  - MetaLearner: 2-layer neural network (input→hidden→output) with ReLU + sigmoid, outer-loop meta-gradient training, seedable PRNG for determinism
  - FastAdapter: inner-loop few-shot adaptation (< 5 steps convergence), BCL loss, convergence detection
  - TaskAgnosticLearner: cross-domain shared representation learning via success-weighted feature aggregation
  - MetaSystem: full orchestrator wiring learner + adapter + agnostic learner

### Architecture

```
MetaSystem.trainOnBatch(batches)
  → MetaLearner.metaTrain(batches, steps)
    → For each task: clone params → inner-loop adapt → evaluate query loss
      → Meta-gradient update (outer loop)

MetaSystem.adaptToNewTask(taskId, supportSet, domain)
  → FastAdapter.adapt(supportSet)
    → TaskAgnosticLearner.computeOverlap(features, domain)
```

### Tests

- 25 new tests in tests/meta.test.ts
- Total: 60 tests (3 files), zero regressions

### Dependencies

- Zero external npm dependencies

---

## [5.5.0] - 2026-06-01

### Added

- **Continual Learning Layer** (TypeScript): Foundation for lifelong learning
  - ContinualLearner: task lifecycle management (beginTask → observe → endTask), rolling success rate, per-domain queries
  - ForgettingPreventer: EWC (Elastic Weight Consolidation) with diagonal Fisher matrix, memory replay buffer (reservoir sampling, 1000 cap)
  - KnowledgeAccumulator: cross-task knowledge distillation, domain-filtered retrieval, transfer candidate identification
  - ContinualSystem: full orchestrator wiring learner + forgetting + accumulator

### Architecture

```
ContinualSystem.processExperience(taskId, taskType, domain, features, success)
  → ContinualLearner.observe(taskId, success, features)
    → ForgettingPreventer.updateImportance(taskId, features, success)

ContinualSystem.finalizeTask(taskId)
  → ContinualLearner.endTask(taskId)
    → ForgettingPreventer.computeFisher(taskId)
      → KnowledgeAccumulator.storeKnowledge(taskId, task)
```

### Tests

- 26 new tests in tests/continual.test.ts
- Total: 35 tests (2 files), zero regressions

### Dependencies

- Zero external npm dependencies

---

## [4.4.0] - 2026-06-01

### Added

- **MUSE Capability Awareness**: Meta-cognitive Understanding of Skill Expertise
  - CapabilityEstimator: per-domain success rate, confidence scaling, trend detection (improving/stable/declining)
  - BoundaryDetector: detects insufficient_samples, low_success_rate, within_boundary
  - HelpSeeker: generates help requests with request_type (guidance/execute/escalate) and suggested_action
  - MUSE orchestrator: full pipeline evaluate() → estimate → detect → help
  - Persist/load via JSON round-trip

### Tests

- 22 new tests in tests/test_muse.py
- Total: 128 tests, zero regressions

---

## [4.0.0] - 2026-05-26

### Added

- **ProcessRewardModel (PRM)**: Step-level reward scoring
  - StepEvaluator: Score each reasoning step (0-1) with confidence
  - TrajectoryScorer: Aggregate step scores (average/min/product/weighted)
  - FeedbackGenerator: Generate actionable improvement feedback

- **OnlineLearner (TT-SI)**: Continuous online learning without forgetting
  - OnlineUpdater: Incremental update from new experiences
  - ExperienceBuffer: Prioritized replay ring buffer (configurable capacity)
  - EWC (Elastic Weight Consolidation): Prevent catastrophic forgetting
  - Thread-safe concurrent read/write

- **C2Integration**: Metacognitive learning control via claw-cog
  - C2Bridge: Receive confidence/anomaly signals from claw-cog Governance
  - AdaptiveLearningRate: Auto-adjust based on C2 confidence
  - SafetyGate: Block unsafe learning adjustments
  - Graceful degradation when claw-cog unavailable

### Tests

- 38 new tests (13 PRM + 12 Online + 10 C2 + 3 Integration)
- All existing tests pass with zero regressions

### Dependencies

- claw-cog >= v3.1.0 (optional, for C2 integration)
- claw-mem >= v3.2.0 (optional)

---

## [3.0.0] - 2026-05-24

### Added

- **Self-Play RL Architecture**
  - `Proposer`: Task generation with curriculum learning and adaptive difficulty
  - `Solver`: Task execution with 3 strategies (direct, exploratory, pattern_match)
  - `Judge`: Process rewards with step-level evaluation and natural language feedback

- **SkillLibrary**
  - Store and retrieve skills via claw-mem Procedural Memory
  - 3-factor scoring (task_type=5pts, keyword=2pts, success_rate*5)
  - Rolling average success rate updates from experience
  - Graceful degradation to in-memory when claw-mem unavailable

- **SelfPlayRL Orchestrator**
  - Complete training loop: Proposer → Solver → Judge → Skill Update
  - Adaptive difficulty progression based on rolling success rate
  - 7 callback event hooks for monitoring and logging
  - Checkpoint save/load with JSON persistence
  - Early stopping based on success rate threshold

- **Episode Data Structure**
  - Full lifecycle capture: task → solution → evaluation → reward

- **Tests**
  - 109 unit + integration tests across all four phases
  - Test coverage > 85%

### Dependencies

- claw-mem >= v3.2.0
- claw-cog >= v3.1.0