// Copyright 2026 Peter Cheng — Licensed Apache-2.0

/** Regression tests for RuleEngine persistence (PR #22 review, B1/B2/S1–S3). */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { RuleEngine } from "../../../src/rules/rule_engine";

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "rule-engine-persist-"));
}

const STORE = "learned-rules.json";

describe("RuleEngine persistence", () => {
  let dir: string;

  beforeEach(() => {
    dir = tmpDir();
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("round-trips counters and rules across instances", () => {
    const a = new RuleEngine({ workspaceDir: dir });
    a.collectFeedback({ task: "openclaw status check", success: true, tool: "exec" } as never);

    expect(fs.existsSync(path.join(dir, STORE))).toBe(true);

    const b = new RuleEngine({ workspaceDir: dir });
    expect(b.state.totalFeedback).toBe(1);
    expect(b.state.successRate).toBe(1);
    expect(b.state.learnedRules).toBe(1);
    expect(b.getLearnedRules(10)[0].content).toContain("openclaw status check");
  });

  // B1: keys must be stored, never re-derived from display text.
  it("keeps keys stable when the task itself contains ' → ' (ASCII)", () => {
    const task = "deploy → prod";
    const a = new RuleEngine({ workspaceDir: dir });
    for (let i = 0; i < 6; i++) a.collectFeedback({ task, success: true, tool: "exec" } as never);
    expect(a.suggest(task).recommendedTool).not.toBe("auto-detect");

    const b = new RuleEngine({ workspaceDir: dir });
    expect(b.suggest(task).recommendedTool).not.toBe("auto-detect");

    b.collectFeedback({ task, success: true, tool: "exec" } as never);
    expect(b.state.learnedRules).toBe(1);
  });

  it("keeps keys stable when the task contains ' → ' inside CJK text", () => {
    const task = "部署 → 生产环境";
    const a = new RuleEngine({ workspaceDir: dir });
    for (let i = 0; i < 6; i++) a.collectFeedback({ task, success: true, tool: "deploy" } as never);

    const b = new RuleEngine({ workspaceDir: dir });
    b.collectFeedback({ task, success: true, tool: "deploy" } as never);
    expect(b.state.learnedRules).toBe(1);
  });

  it("keeps keys stable for quotes, newlines and unicode tasks", () => {
    const tasks = [
      'say "hi" now',
      "line one\nline two",
      "café ✅ task",
      "→ leading arrow",
      "trailing arrow →",
    ];
    const a = new RuleEngine({ workspaceDir: dir });
    for (const t of tasks) a.collectFeedback({ task: t, success: true, tool: "t" } as never);

    const b = new RuleEngine({ workspaceDir: dir });
    expect(b.state.learnedRules).toBe(a.state.learnedRules);
    for (const t of tasks) {
      b.collectFeedback({ task: t, success: true, tool: "t" } as never);
    }
    expect(b.state.learnedRules).toBe(a.state.learnedRules);
  });

  // S2: counters must persist on failures too.
  it("persists counters for negative feedback", () => {
    const a = new RuleEngine({ workspaceDir: dir });
    a.collectFeedback({ task: "ok thing", success: true, tool: "exec" } as never);
    a.collectFeedback({ task: "bad thing", success: false, tool: "exec" } as never);
    expect(a.state.totalFeedback).toBe(2);
    expect(a.state.successRate).toBe(0.5);

    const b = new RuleEngine({ workspaceDir: dir });
    expect(b.state.totalFeedback).toBe(2);
    expect(b.state.successRate).toBe(0.5);
  });

  // S1: a fresh engine must not pretend it just learned something.
  it("reports lastLearnAt = 0 when nothing was ever learned", () => {
    expect(new RuleEngine().state.lastLearnAt).toBe(0);
    expect(new RuleEngine({ workspaceDir: dir }).state.lastLearnAt).toBe(0);
  });

  it("reports a real lastLearnAt after learning and keeps it across reloads", () => {
    const before = Date.now();
    const a = new RuleEngine({ workspaceDir: dir });
    a.collectFeedback({ task: "learn me", success: true, tool: "exec" } as never);
    const learnedAt = a.state.lastLearnAt;
    expect(learnedAt).toBeGreaterThanOrEqual(before);
    expect(new RuleEngine({ workspaceDir: dir }).state.lastLearnAt).toBe(learnedAt);
  });

  // Corrupt store: never throw, degrade to clean, rewrite on next learn.
  it("starts clean on a corrupt store and recovers after the next learn", () => {
    const file = path.join(dir, STORE);
    fs.writeFileSync(file, "{not json");

    const warns: string[] = [];
    const a = new RuleEngine({ workspaceDir: dir, onWarn: (m) => warns.push(m) });
    expect(a.state.totalFeedback).toBe(0);
    expect(a.state.learnedRules).toBe(0);
    expect(a.state.lastLearnAt).toBe(0);
    expect(warns).toHaveLength(1);

    a.collectFeedback({ task: "recovered", success: true, tool: "exec" } as never);
    expect(JSON.parse(fs.readFileSync(file, "utf8")).rules).toHaveLength(1);
  });

  it("starts clean on a half-valid store instead of keeping partial state", () => {
    const file = path.join(dir, STORE);
    fs.writeFileSync(
      file,
      JSON.stringify({
        version: 2,
        totalFeedback: 9,
        successCount: 9,
        lastLearnAt: 123,
        rules: [{ key: "good", rule: { ruleId: "r", content: "c", confidence: 0.3, hits: 1 } }, { nope: true }],
      }),
    );
    const a = new RuleEngine({ workspaceDir: dir });
    expect(a.state.totalFeedback).toBe(0);
    expect(a.state.learnedRules).toBe(0);
  });

  it("ignores a store written by an older schema version", () => {
    const file = path.join(dir, STORE);
    fs.writeFileSync(
      file,
      JSON.stringify({
        version: 1,
        totalFeedback: 5,
        successCount: 5,
        lastLearnAt: 1,
        rules: [{ ruleId: "r", content: "Pattern: x → y", confidence: 0.3, hits: 2 }],
      }),
    );
    expect(new RuleEngine({ workspaceDir: dir }).state.learnedRules).toBe(0);
  });

  // S3: writes must not leave a truncated file behind.
  it("persists atomically, leaving no temp file", () => {
    const a = new RuleEngine({ workspaceDir: dir });
    a.collectFeedback({ task: "atomic write", success: true, tool: "exec" } as never);
    a.collectFeedback({ task: "atomic write", success: true, tool: "exec" } as never);

    expect(fs.existsSync(path.join(dir, `${STORE}.tmp`))).toBe(false);
    expect(() => JSON.parse(fs.readFileSync(path.join(dir, STORE), "utf8"))).not.toThrow();
  });

  it("survives an unwritable workspaceDir without breaking collectFeedback", () => {
    const parent = path.join(dir, "file-not-dir");
    fs.writeFileSync(parent, "x");

    const warns: string[] = [];
    const engine = new RuleEngine({
      workspaceDir: path.join(parent, "nested"),
      onWarn: (m) => warns.push(m),
    });

    expect(() =>
      engine.collectFeedback({ task: "still learns", success: true, tool: "exec" } as never),
    ).not.toThrow();
    expect(engine.state.totalFeedback).toBe(1);
    expect(engine.state.learnedRules).toBe(1);
    expect(warns.length).toBeGreaterThan(0);
  });

  // S3 follow-up: a throwing warning sink must not break feedback collection.
  it("still collects feedback when onWarn itself throws", () => {
    const blocker = path.join(dir, "other-file-not-dir");
    fs.writeFileSync(blocker, "x");
    const engine = new RuleEngine({
      workspaceDir: path.join(blocker, "nested"),
      onWarn: () => {
        throw new Error("onWarn exploded");
      },
    });
    expect(() =>
      engine.collectFeedback({ task: "thanks", success: true, tool: "exec" } as never),
    ).not.toThrow();
    expect(engine.state.totalFeedback).toBe(1);
    expect(engine.state.learnedRules).toBe(1);
  });

  it("still starts clean when onWarn throws on a corrupt store", () => {
    const file = path.join(dir, STORE);
    fs.writeFileSync(file, "{not json");
    let engine!: RuleEngine;
    expect(() => {
      engine = new RuleEngine({
        workspaceDir: dir,
        onWarn: () => {
          throw new Error("onWarn exploded");
        },
      });
    }).not.toThrow();
    expect(engine.state.totalFeedback).toBe(0);
  });

  // Regression guard: no workspaceDir / persist:false must match old behaviour.
  it("stays in-memory when workspaceDir is omitted", () => {
    const a = new RuleEngine();
    a.collectFeedback({ task: "memory only", success: true, tool: "exec" } as never);
    expect(a.state.learnedRules).toBe(1);
    expect(fs.readdirSync(dir)).toHaveLength(0);
  });

  it("stays in-memory when persist is false even with a workspaceDir", () => {
    const a = new RuleEngine({ workspaceDir: dir, persist: false });
    a.collectFeedback({ task: "memory only", success: true, tool: "exec" } as never);
    expect(a.state.learnedRules).toBe(1);
    expect(fs.readdirSync(dir)).toHaveLength(0);
  });
});
