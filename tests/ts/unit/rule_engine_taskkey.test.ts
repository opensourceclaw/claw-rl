// Copyright 2026 Peter Cheng — Licensed Apache-2.0

/** Regression tests for issue #26: non-ASCII tasks must not share a rule key. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { RuleEngine } from "../../../src/rules/rule_engine";

const STORE = "learned-rules.json";

function v2Store(rules: Array<{ key: string; rule: Record<string, unknown> }>) {
  return JSON.stringify({
    version: 2,
    totalFeedback: 7,
    successCount: 5,
    lastLearnAt: 123,
    rules,
  });
}

describe("RuleEngine task keys (issue #26)", () => {
  // Exact reproduction from the issue: two different CJK tasks, same length.
  it("keeps distinct CJK tasks in distinct rules", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "部署到生产环境", success: true, tool: "deploy" });
    engine.collectFeedback({ task: "发布到测试环境", success: true, tool: "release" });

    expect(engine.state.learnedRules).toBe(2);
    const rules = engine.getLearnedRules(10);
    expect(rules).toHaveLength(2);
    expect(rules.every((rule) => rule.hits === 1)).toBe(true);
    expect(rules.some((rule) => rule.content.includes("部署到生产环境"))).toBe(true);
    expect(rules.some((rule) => rule.content.includes("发布到测试环境"))).toBe(true);
  });

  it("accumulates hits only for the matching CJK task", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "部署到生产环境", success: true, tool: "deploy" });
    engine.collectFeedback({ task: "部署到生产环境", success: true, tool: "deploy" });
    engine.collectFeedback({ task: "发布到测试环境", success: true, tool: "release" });

    expect(engine.state.learnedRules).toBe(2);
    const rules = engine.getLearnedRules(10);
    const deploy = rules.find((rule) => rule.content.includes("部署到生产环境"));
    const release = rules.find((rule) => rule.content.includes("发布到测试环境"));
    expect(deploy?.hits).toBe(2);
    expect(release?.hits).toBe(1);
  });

  it("suggest() resolves a CJK task to its own rule only", () => {
    const engine = new RuleEngine();
    for (let i = 0; i < 10; i++) {
      engine.collectFeedback({ task: "部署到生产环境", success: true, tool: "deploy" });
    }
    expect(engine.suggest("部署到生产环境").confidence).toBeGreaterThan(0.5);
    expect(engine.suggest("发布到测试环境").recommendedTool).toBe("auto-detect");
  });

  it("groups tasks that differ only by case", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "Deploy", success: true, tool: "deploy" });
    engine.collectFeedback({ task: "deploy", success: true, tool: "deploy" });
    engine.collectFeedback({ task: "DEPLOY", success: true, tool: "deploy" });

    expect(engine.state.learnedRules).toBe(1);
    expect(engine.getLearnedRules(10)[0].hits).toBe(3);
  });

  // VETO regression: the previous slug folded `C++` and `C#` into one key.
  it("keeps 'Fix C++ build' and 'Fix C# build' in separate rules", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "Fix C++ build", success: true, tool: "clang++" });
    engine.collectFeedback({ task: "Fix C# build", success: true, tool: "dotnet" });

    expect(engine.state.learnedRules).toBe(2);
    const rules = engine.getLearnedRules(10);
    expect(rules).toHaveLength(2);
    expect(rules.every((rule) => rule.hits === 1)).toBe(true);
    expect(rules.some((rule) => rule.content.includes("Fix C++ build"))).toBe(true);
    expect(rules.some((rule) => rule.content.includes("Fix C# build"))).toBe(true);
  });

  it("does not collide distinct ASCII tasks", () => {
    const engine = new RuleEngine();
    engine.collectFeedback({ task: "deploy production", success: true });
    engine.collectFeedback({ task: "deploy staging", success: true });
    engine.collectFeedback({ task: "foo bar", success: true });
    engine.collectFeedback({ task: "foo  bar", success: true });
    expect(engine.state.learnedRules).toBe(4);
  });
});

describe("RuleEngine store migration (v2 → v3, issue #26)", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "rule-engine-v3-"));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("resets a v2 store once and rewrites it as version 3", () => {
    fs.writeFileSync(
      path.join(dir, STORE),
      v2Store([
        {
          key: "_______",
          rule: {
            ruleId: "rule_old",
            content: "Pattern: 部署到生产环境 → deploy",
            confidence: 0.8,
            hits: 4,
          },
        },
      ]),
    );

    const engine = new RuleEngine({ workspaceDir: dir });
    expect(engine.state.learnedRules).toBe(0);
    expect(engine.state.totalFeedback).toBe(0);
    expect(engine.state.lastLearnAt).toBe(0);

    const onDisk = JSON.parse(fs.readFileSync(path.join(dir, STORE), "utf8"));
    expect(onDisk.version).toBe(3);
    expect(onDisk.rules).toEqual([]);
  });

  it("learns independent rules after migrating a v2 store", () => {
    fs.writeFileSync(
      path.join(dir, STORE),
      v2Store([
        {
          key: "_______",
          rule: {
            ruleId: "rule_old",
            content: "Pattern: 部署到生产环境 → deploy",
            confidence: 0.8,
            hits: 4,
          },
        },
      ]),
    );

    const engine = new RuleEngine({ workspaceDir: dir });
    engine.collectFeedback({ task: "部署到生产环境", success: true, tool: "deploy" });
    engine.collectFeedback({ task: "发布到测试环境", success: true, tool: "release" });

    const onDisk = JSON.parse(fs.readFileSync(path.join(dir, STORE), "utf8"));
    expect(onDisk.version).toBe(3);
    expect(onDisk.rules).toHaveLength(2);

    const reloaded = new RuleEngine({ workspaceDir: dir });
    expect(reloaded.state.learnedRules).toBe(2);
  });
});
