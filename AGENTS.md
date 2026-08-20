# AGENTS.md — ClawRL

## Project

self-play reinforcement learning — learns from feedback through Binary RL and OPD

## Commands

- `npm run build` — TypeScript compile
- `npm test` — vitest

## Conventions

- TypeScript, English-only code, comments sparse
- Plugin manifest: `openclaw.plugin.json`
- Plugin source: `openclaw_plugin/index.ts`
- Do not bypass tests to land changes

## Red Lines

- Don't exfiltrate private data
- Don't run destructive commands without asking
- When in doubt, ask
