# Release Notes — claw-rl v6.8.1

**Date**: 2026-12-02
**Theme**: claw-rl can actually learn again — feedback triggers, rules persist, and restarts no longer wipe them.

## Summary

`claw-rl` reported `totalFeedback: 0, learnedRules: 0` indefinitely. Two independent defects were responsible:

1. **The trigger chain was dead.** `message_received` read `event.message.content`, but OpenClaw 2026.11.13 declares
   `PluginHookMessageReceivedEvent` as a flat `{ content, from, ... }` object. The nested path was always `undefined`,
   so no feedback was ever collected.
2. **Nothing was persisted.** `RuleEngine` kept its rules in a `Map` only. Every gateway restart reset the counters,
   and the plugin's configured `workspaceDir` was read into a config object the engine never received.

Both are fixed, and the fix is proven live: a positive message produces `learned-rules.json`, and the counters survive
a full gateway restart unchanged.

## New in this version

1. **Rule persistence** — `src/rules/rule_engine.ts`
   - `RuleEngine({ workspaceDir })` hydrates from `<workspaceDir>/learned-rules.json` on construction and persists after
     every feedback, success or failure.
   - Store format is `version: 2` with explicit `{ key, rule }` entries, so a task that itself contains `" → "` reloads
     under the same key and does not spawn duplicate rules.
   - Writes are `writeFileSync(tmp)` + `renameSync`, keeping the previous file intact if a write is interrupted.
   - `lastLearnAt` returns `0` when nothing has ever been learned instead of faking freshness with `Date.now()`.
   - Persistence is best-effort: an unwritable directory or corrupt store degrades to a clean in-memory state without
     throwing, and a warning sink that itself throws cannot break `collectFeedback`.
   - No `workspaceDir` (or `persist: false`) keeps the old purely in-memory behaviour.

2. **Official hook event shape** — `claw_rl_plugin/index.ts`
   - New `getEventText()` reads `event.content` first and falls back to the legacy `event.message.content`; arrays of
     text blocks are supported.
   - The learned task is now the real user text (`Pattern: good job, thanks → auto`) instead of the literal
     `"positive"` / `"negative"` classification tag.

3. **CI guards the committed dist** — `npm run build` regenerates `claw_rl_plugin/dist`; CI now runs
   `git diff --exit-code -- claw_rl_plugin/dist/` so a stale committed entry cannot ship again.

## Verification

- `72 files / 640 tests pass`, `tsc --noEmit` clean in the root project and `claw_rl_plugin`.
- New tests: `tests/ts/unit/rule_engine_persistence.test.ts` (16) and `tests/plugin-hooks.test.ts` (7). Both were
  confirmed to fail against the pre-fix implementation.
- Independent code review (two rounds on each PR) with re-run verification in clean worktrees.
- Live gateway: positive feedback → `learned-rules.json` (`version: 2`, `totalFeedback: 1`); gateway restart →
  `totalFeedback: 2 / learnedRules: 1 / hits: 2` still present, `lastLearnAt` byte-identical; new process log shows
  `[claw-rl] Service started (direct TS mode)` and `Loaded 1 rules for session`.

## Known issues (not addressed here)

- `_taskKey` collapses non-ASCII tasks (two six-character Chinese tasks both become `______`), so distinct CJK feedback
  can overwrite each other. Tracked separately.
- The plugin module took ~45 s to prepare during a full gateway start, which can push `openclaw health` past its
  timeout. Tracked separately.
