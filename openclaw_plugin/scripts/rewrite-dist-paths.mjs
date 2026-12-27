#!/usr/bin/env node
// The plugin compiles from openclaw_plugin/index.ts to openclaw_plugin/dist/index.js.
// Imports of the repo-root build (`../dist/...` from source) must become
// `../../dist/...` in the emitted tree. Portable replacement for the previous
// GNU/BSD-incompatible `sed -i ''` build step.
import { existsSync, readFileSync, writeFileSync } from "fs";

for (const file of ["dist/index.js", "dist/index.d.ts", "dist/index.d.ts.map"]) {
  if (!existsSync(file)) continue;
  const before = readFileSync(file, "utf8");
  const after = before.replace(/(?<!\.)\.\.\/dist\//g, "../../dist/");
  if (after !== before) writeFileSync(file, after);
}
