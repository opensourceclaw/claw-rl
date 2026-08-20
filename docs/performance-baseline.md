# claw-rl Performance Baseline

> Generated: 2026-08-20 · macOS Darwin 20.6.0 · Node v22.23.1
> Run: `node scripts/perf-baseline.mjs`

## Paths measured

1. **Plugin cold load** — require(compiled `openclaw_plugin/index.js`) + `register(api)` (10 subprocess samples)
2. **Tool calls** — `learning_status` (300) + `get_learned_rules` (200 in-process samples)

## Numbers

| Path | n | mean (ms) | p95 (ms) | p99 (ms) | min (ms) | max (ms) |
|------|---|-----------|----------|----------|----------|----------|
| pluginColdLoad | 10 | 4.741 | 7.499 | 7.499 | — | — |
| learning_status | 300 | 0.003 | 0.005 | 0.020 | — | — |
| get_learned_rules | 200 | 0.007 | 0.004 | 0.018 | — | — |

## Method notes

- `openclaw_plugin/` is not in `tsconfig include`; the script compiles it with
  `npx tsc` into `.perf-tmp/` (cleaned up after run).
- The repo package.json is `"type": "module"`, so the script copies `dist/`
  into `.perf-tmp/` with its own `"type": "commonjs"` override — CJS `require()`
  of the compiled output fails under the repo root's ESM scope otherwise.
- Tools run through the `TsBridge` in-process simulator (no Python subprocess).
- Baseline date: 2026-08-20 (MDT B-ALL-3).
