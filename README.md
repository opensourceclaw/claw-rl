# claw-rl

<div align="center">

**Reinforcement Learning Core for Agent**

*Local-First Self-Improvement · Pattern Recognition · Gated Policy Optimization*

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Version](https://img.shields.io/badge/Version-6.8.3-blue.svg)](https://github.com/opensourceclaw/claw-rl/releases)
[![CI](https://github.com/opensourceclaw/claw-rl/actions/workflows/ci.yml/badge.svg)](https://github.com/opensourceclaw/claw-rl/actions/workflows/ci.yml)

</div>

---

## Project Overview

claw-rl is the family's **reinforcement learning core** (Local-First) — the largest claw-* component (166 source files, 69 test files): reward modeling, learned rules, pattern recognition, value learning, self-play, multi-armed bandits, continual learning, ethics/values layers, and gated policy optimization. Fully TypeScript since v6.0.0 (complete Python migration — no Python files remain in the repo).

claw-rl consumes the family's canonical evaluation contract: its verdict dialect (`good / neutral / bad`) maps into the claw-eva-owned `EvaluationResult` (`good→pass / neutral→neutral / bad→fail`, raw verdict preserved verbatim in `sourceVerdict`), and eva's `contractRiskScore` feeds rl's forward synthesis (`rPrecision = w·diff + (1−w)·contractRisk`) — the two components are schema- and formula-locked across repos.

### Core Features

| Feature | Description |
|---------|-------------|
| **Learning Loop** | End-to-end learning loop with automatic feedback collection (v6.2.0), learning-effect tracking + rule conflict detection (v6.3.0) |
| **Pattern Recognition** (v6.4.0) | Temporal / behavioral / contextual / anomaly recognizers + aggregation engine (`src/pattern/`) |
| **Value Learning** (v6.4.0) | Value learner / value reasoner / scenario rules (`src/values/`) |
| **Capability Layer** (v6.1.0) | `rl-train` / `rl-evaluate` / `rl-reward` / `policy-optimize` capabilities for OpenClaw Runtime |
| **LLM PRM Judge** | Process-reward-model judging over trajectories (`llm_prm_judge.ts`) |
| **Rich Strategy Surface** | MAB · self-play · continual learning · multitask · Pareto · meta-learning · ethics/values · skill library (`src/` feature map) |
| **Dual Plugin Surfaces** | OpenClaw plugin (`openclaw_plugin/`, tools: `rl_learning_status` / `rl_get_learned_rules` / `rl_apply_policy`) + pi agent adapter (since v6.5.0) |
| **Local-First** | Learning happens on the host — no training cloud, no data exfiltration |

### Why claw-rl?

"RL for agents" usually means either GPU fine-tuning farms or prompt-level self-tuning theater. claw-rl implements a local-first middle path:

- **Rules and patterns, not weights**: learned artifacts are inspectable rules/policies — not opaque gradients
- **Conflict-aware**: rule conflicts are detected, not silently last-write-wins
- **Effect-tracked**: every learning effect is measured (v6.3.0), so "did it help?" has an answer
- **Family-contract native**: verdicts and risk scores speak the family's schema-locked `EvaluationResult` language

---

## Competitive Analysis

We compare claw-rl against the most common agent-learning approaches: **prompt-level self-tuning**, **GPU fine-tuning pipelines**, and **hosted RL/optimization services**.

Note: these are approach patterns; claw-rl is a dedicated local-first learning runtime.

### Comprehensive Comparison

| Dimension | claw-rl | Prompt self-tuning | GPU fine-tuning | Hosted RL services |
|----------|----------|--------------------|-----------------|--------------------|
| Learned artifact | Inspectable rules/policies/patterns | Prompt text | Model weights | Vendor model |
| Hardware | None (local-first) | None | GPU cluster | Vendor |
| Conflict handling | Detection + resolution layer | Silent overwrite | Catastrophic forgetting | Vendor |
| Effect measurement | Learning-effect tracking (v6.3.0) | Anecdotal | Eval suites | Vendor dashboards |
| Safety alignment | Ethics/values layers + family governance contract | None | RLHF-dependent | Vendor |
| Data locality | Fully local | Local | Local/dataset upload | Data leaves host |
| Trajectory compatibility | Family EvaluationResult contract (schema-locked) | None | Custom formats | Vendor formats |

### When to Choose Which

| Use Case | Recommended |
|----------|-------------|
| Local-first rule/policy learning for claw-* agents | claw-rl |
| Verdict-compatible learning across the claw-* family | claw-rl |
| Deep capability change in the base model | GPU fine-tuning pipeline |
| Quick prompt iteration | Prompt self-tuning |

### Summary

Prompt self-tuning approximates *learning* with extra words; claw-rl implements the *machinery* — rewards, patterns, values, conflicts, effects — as local-first, inspectable, contract-locked learning.

---

## Milestones and Progress

| Version | Date | Theme | Status |
|---------|------|-------|--------|
| v6.8.3 | 2026-12-13 | claw-rl loads from its compiled entry (#27) | Current |
| v6.8.2 | 2026-12-04 | Non-ASCII tasks keep their own rule keys (#26) |  |
| v6.8.1 | 2026-12-02 | Learned rules survive restarts (#22) |  |
| v6.8.0 | 2026-11-30 | reload.turnHandover (#20) |  |
| v6.7.0 | — | manifest-current (SignalDeriver surface referenced by claw-eva's contractRiskScore integration; CHANGELOG entry pending) | |
| v6.6.0 | — | manifest-current (SignalDeriver referenced by claw-eva contract docs; CHANGELOG entry pending) | |
| v6.5.0 | 2026-08-22 | pi agent adapter (`pi_plugin/`) | |
| v6.4.0 | 2026-08-13 | Pattern recognition (temporal/behavioral/contextual/anomaly) + value learning | |
| v6.3.0 | 2026-08-11 | Learning-effect tracking + rule conflict detection | |
| v6.2.0 | 2026-08-11 | Automatic feedback collection | |
| v6.1.0 | 2026-07-31 | Capability Layer migration | |
| v6.0.0 | 2026-07-31 | Complete TypeScript migration (all Python code) | |
| v5.x | 2026-06/07 | Marketplace-era line (MAB, self-play, skill library, muse, pareto…) | |
| v4.0.0 | 2026-05-26 | Distributed-era line | |
| v3.0.0 | 2026-05-24 | Pattern evolution line | |

> Note: v6.6.0/v6.7.0 are the manifest/registry-current versions; their CHANGELOG entries are pending (module headers and claw-eva contract docs reference their surfaces). Backfill tracked as housekeeping.

---

## Installation

### Prerequisites

- **Node.js**: 18 or higher
- **npm**: Latest version
- Optional peer: `@earendil-works/pi-agent-core >= 0.84.2` (pi adapter only)

### Quick Install

```bash
git clone https://github.com/opensourceclaw/claw-rl.git
cd claw-rl
npm install
npm run build
```

> The OpenClaw plugin entry (`openclaw_plugin/`) resolves against the built `dist/` — run the build before wiring the plugin.

### As OpenClaw Plugin

The plugin **id** is `claw-rl` (kind `rl`), entry `./openclaw_plugin/index.ts`, `activation.onStartup: true` — the `rl_learning_status` / `rl_get_learned_rules` / `rl_apply_policy` tools register automatically at gateway startup.

claw-rl is a **standalone (slot-less) plugin**: slot keys (`plugins.slots.`) only exist for `memory` (claw-mem) and `contextEngine` (claw-ctx). Reinforcement learning has no runtime slot, so claw-rl is enabled by id — the sanctioned enable path is the plugin CLI:

```bash
openclaw plugins install <claw-rl.tgz-or-dir> --force --accept-capabilities
```

If your config uses the exclusive `plugins.allow` list, the id to list is `claw-rl`:

```json
{
  "plugins": {
    "allow": ["claw-rl"]
  }
}
```

### As Pi Agent Plugin

claw-rl ships a **pi agent** adapter (`pi_plugin/`, since v6.5.0) wrapping the RL tools as pi `AgentTool` definitions (TypeBox schema).

- **Entry**: `pi_plugin/index.ts`, exported as `./pi` from the package.
- **Peer dependency**: `@earendil-works/pi-agent-core >= 0.84.2`.

### Verify Installation

```bash
# Run the test suite (69 test files)
npm test

# Check version
node -p "require('./package.json').version"
```

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                          claw-rl                                 │
│                                                                  │
│  Learning loop     feedback → learning-loop → effects (v6.2-6.3)│
│  Perception        pattern/ (temporal·behavioral·contextual·     │
│                    anomaly) + values/ (learner·reasoner)         │
│  Strategy surface  mab · self_play · multitask · pareto ·        │
│                    meta · continual · muse · skill_library       │
│  Judgement         judge/ + llm_prm_judge (process rewards)      │
│  Guardrails        ethics/ · values/ · security/ · contract/     │
│  Learning output   rules/ · skill_library · policy optimization  │
│  Family contract   verdict dialect good/neutral/bad →            │
│                    canonical EvaluationResult (claw-eva owner);  │
│                    contractRiskScore → rPrecision synthesis      │
└──────────────────────────────────────────────────────────────────┘
   ↗ OpenClaw plugin: rl_learning_status / rl_get_learned_rules / rl_apply_policy
   ↗ pi adapter: same tools as AgentTool definitions
```

---

## Usage

### Via OpenClaw Tools

```json
{ "tool": "rl_learning_status", "params": {} }
{ "tool": "rl_get_learned_rules", "params": {} }
{ "tool": "rl_apply_policy", "params": {} }
```

### Capability Surface

The capability layer (v6.1.0) exposes `rl-train`, `rl-evaluate`, `rl-reward`, `policy-optimize` for the OpenClaw Runtime; the pi adapter wraps the same surfaces as `AgentTool` definitions.

### Family Contract (v2.7.0 interop)

claw-rl's verdict dialect maps into the canonical `EvaluationResult` owned by claw-eva (`good→pass`, `neutral→neutral`, `bad→fail`; raw verdict preserved verbatim; sample size carried; totalReward deliberately NOT normalized). eva's `contractRiskScore` feeds rl's forward synthesis with quality semantics (higher is better).

---

## Testing

```bash
# Full suite (69 test files)
npm test
```

---

## Contributing

We welcome contributions from the community!

### How to Contribute

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Development Setup

```bash
git clone https://github.com/opensourceclaw/claw-rl.git
cd claw-rl
npm install
npm test
npm run build
```

---

## License

This project is licensed under the [Apache License 2.0](./LICENSE).

### Why Apache 2.0?

- **Permissive**: Allows commercial use and modifications
- **Safe**: Provides patent protections for contributors
- **Compatible**: Works well with other open source licenses
- **Industry Standard**: Used by Google, IBM, and other major projects

---

## Support

- **Issue Tracker**: [github.com/opensourceclaw/claw-rl/issues](https://github.com/opensourceclaw/claw-rl/issues)
- **Discussions**: [github.com/opensourceclaw/claw-rl/discussions](https://github.com/opensourceclaw/claw-rl/discussions)

---

<div align="center">

Made with love by the OpenSourceClaw Community

</div>
