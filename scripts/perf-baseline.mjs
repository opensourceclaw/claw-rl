#!/usr/bin/env node
/**
 * claw-rl v6.4.0 — Performance Baseline
 *
 * Paths:
 *   1. Plugin cold load  — require(compiled openclaw_plugin/index.js) + register (10 subprocess samples)
 *   2. Tool calls        — learning_status (300) + get_learned_rules (200 in-process samples)
 *
 * Usage: node scripts/perf-baseline.mjs
 * No new npm dependencies (node:child_process / node:perf_hooks / tsc from devDeps).
 */

import { execFileSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PLUGIN_TS = path.join(ROOT, "openclaw_plugin", "index.ts");

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  return {
    n: samples.length,
    meanMs: Number(mean.toFixed(3)),
    p95Ms: Number(q(0.95).toFixed(3)),
    p99Ms: Number(q(0.99).toFixed(3)),
    minMs: Number(sorted[0].toFixed(3)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(3)),
  };
}

function runNode(code, cwd = ROOT) {
  return execFileSync(process.execPath, ["-e", `(async () => {\n${code}\n})().catch((e) => { console.error(e); process.exit(1); });`], {
    cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

// Compile openclaw_plugin/index.ts (not in tsconfig include) into .perf-tmp/.
// Repo package.json is "type": "module", so CJS require() of anything under
// ROOT (incl. via symlink) gets treated as ESM and fails; openclaw_plugin
// imports "../dist/*.js", so dist/ is copied into the outDir, which has its
// own "type": "commonjs" override.
const OUT = path.join(ROOT, ".perf-tmp");
function compilePlugin() {
  fs.rmSync(OUT, { recursive: true, force: true });
  execFileSync("npx", ["tsc", PLUGIN_TS, "--outDir", OUT, "--module", "commonjs",
    "--target", "es2022", "--moduleResolution", "node", "--esModuleInterop",
    "--skipLibCheck", "--strict", "false"], { cwd: ROOT, stdio: "ignore" });
  fs.writeFileSync(path.join(OUT, "package.json"), JSON.stringify({ type: "commonjs" }));
  fs.cpSync(path.join(ROOT, "dist"), path.join(OUT, "dist"), { recursive: true });
  const entry = path.join(OUT, "openclaw_plugin", "index.js");
  if (!fs.existsSync(entry)) throw new Error(`compiled plugin entry missing: ${entry}`);
  return entry;
}

function measureColdLoad(entry, n = 10) {
  const code = `
    const t0 = performance.now();
    const mod = require(${JSON.stringify(entry)});
    const plugin = mod.default;
    if (!plugin) { console.error("no plugin export found"); process.exit(1); }
    plugin.register({
      pluginConfig: {},
      logger: { info: () => {}, warn: () => {}, error: () => {} },
      on: () => {},
      registerService: () => {},
      registerTool: () => {},
    });
    console.log(Number((performance.now() - t0).toFixed(3)));
  `;
  const samples = [];
  for (let i = 0; i < n; i++) samples.push(Number(runNode(code)));
  return samples;
}

function measureTools(entry) {
  const code = `
    const mod = require(${JSON.stringify(entry)});
    const plugin = mod.default;
    const tools = {};
    plugin.register({
      pluginConfig: {},
      logger: { info: () => {}, warn: () => {}, error: () => {} },
      on: () => {},
      registerService: () => {},
      registerTool: (factory, opts) => {
        const t = typeof factory === "function" ? factory({}) : factory;
        for (const n of (opts?.names ?? [t.name])) tools[n] = t;
      },
    });

    // warmup
    for (let i = 0; i < 30; i++) await tools.learning_status.execute("id", {});

    let samples = [];
    for (let i = 0; i < 300; i++) {
      const t0 = performance.now();
      await tools.learning_status.execute("id", {});
      samples.push(performance.now() - t0);
    }
    const sort1 = [...samples].sort((a, b) => a - b);
    const mean1 = samples.reduce((a, b) => a + b, 0) / samples.length;
    const q1 = (p) => sort1[Math.min(sort1.length - 1, Math.ceil(p * sort1.length) - 1)];
    console.log("PERF_RESULT:" + JSON.stringify({ n: 300, meanMs: Number(mean1.toFixed(4)), p95Ms: Number(q1(0.95).toFixed(4)), p99Ms: Number(q1(0.99).toFixed(4)) }));

    samples = [];
    for (let i = 0; i < 200; i++) {
      const t0 = performance.now();
      await tools.get_learned_rules.execute("id", {});
      samples.push(performance.now() - t0);
    }
    const sort2 = [...samples].sort((a, b) => a - b);
    const mean2 = samples.reduce((a, b) => a + b, 0) / samples.length;
    const q2 = (p) => sort2[Math.min(sort2.length - 1, Math.ceil(p * sort2.length) - 1)];
    console.log("PERF_RESULT:" + JSON.stringify({ n: 200, meanMs: Number(mean2.toFixed(4)), p95Ms: Number(q2(0.95).toFixed(4)), p99Ms: Number(q2(0.99).toFixed(4)) }));
  `;
  const [status, rules] = runNode(code).split("\n").filter((l) => l.startsWith("PERF_RESULT:")).map((l) => JSON.parse(l.slice(12)));
  return { learning_status: status, get_learned_rules: rules };
}

function main() {
  console.log("=== claw-rl Performance Baseline ===\n");
  console.log(`Environment: ${process.platform} / Node ${process.version}`);
  const entry = compilePlugin();
  console.log("[1/2] Plugin cold load (10 subprocess samples) ...");
  const load = stats(measureColdLoad(entry));
  console.log(`      mean=${load.meanMs}ms p95=${load.p95Ms}ms p99=${load.p99Ms}ms`);
  console.log("[2/2] Tool calls (in-process samples) ...");
  const tools = measureTools(entry);
  for (const [k, v] of Object.entries(tools)) console.log(`      ${k}: mean=${v.meanMs}ms p95=${v.p95Ms}ms p99=${v.p99Ms}ms`);

  const result = {
    generatedAt: new Date().toISOString(),
    environment: { platform: process.platform, arch: process.arch, node: process.version, cpus: os.cpus().length },
    paths: { pluginColdLoad: load, tools },
  };
  fs.rmSync(OUT, { recursive: true, force: true });
  console.log("\n=== JSON ===\n" + JSON.stringify(result, null, 2));
  return result;
}

main();
