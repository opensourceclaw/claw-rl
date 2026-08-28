# Task A: claw-rl pi_plugin/index.ts

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-08-22
**Stage**: code
**SubStage**: implementation
**Priority**: High
**PipelineId**: pipeline-20260822-rl-pi-adapter
**Project**: claw-rl

---

## Task

Create `pi_plugin/index.ts` — 3 AgentTool definitions.

## Tools

### rl_learning_status
- params: `{}`
- calls: `RuleEngine.state`

### rl_get_learned_rules
- params: `{ top_k?: number; context?: string }`
- calls: `RuleEngine.getLearnedRules(topK, context)`

### rl_apply_policy
- params: `{ task: string }`
- calls: `RuleEngine.suggest(task)`

## Pattern

claw-rl is `"type": "module"` (ESM). The openclaw_plugin imports from `../dist/rules/rule_engine.js` (compiled JS). pi_plugin MUST import from `../src/rules/rule_engine.js` (TS source). Check if the source file exists at `src/rules/rule_engine.ts`.

## Reference

- `claw-rsi/pi_plugin/index.ts` (ESM pattern with dynamic import)
- `claw-rl/openclaw_plugin/index.ts` (tool definitions, but note: uses dist import)

## Verification

- `npx tsc --noEmit` or create `tsconfig.pi.json` if needed
- Write reply to `inbox/inbox-results/task-a-pi-plugin-index-complete.md`
