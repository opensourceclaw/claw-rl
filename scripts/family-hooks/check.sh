#!/bin/sh
# family-hooks check (D2, B-tier): hook executable + hooksPath bound + syntax.
# Exit 0 = green. Run from anywhere inside the repo.
set -u

ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
cd "$ROOT" || exit 1

ok=0
if [ ! -x scripts/family-hooks/pre-push ]; then
  echo "[family-hooks] FAIL: scripts/family-hooks/pre-push missing or not executable" >&2
  ok=1
fi
bound=$(git config --get core.hooksPath 2>/dev/null || true)
if [ "$bound" != "scripts/family-hooks" ]; then
  echo "[family-hooks] FAIL: core.hooksPath is '${bound:-<unset>}', expected 'scripts/family-hooks'" >&2
  ok=1
fi
if ! sh -n scripts/family-hooks/pre-push 2>/dev/null; then
  echo "[family-hooks] FAIL: pre-push has a shell syntax error" >&2
  ok=1
fi

if [ "$ok" -eq 0 ]; then
  echo "[family-hooks] OK: $ROOT (core.hooksPath=scripts/family-hooks)"
fi
exit $ok
