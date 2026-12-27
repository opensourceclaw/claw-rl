/**
 * claw-rl — hook wiring tests against the OFFICIAL OpenClaw 2026.11.13
 * `definePluginEntry` shape.
 *
 * Regression for the post-restart finding (2026-12-02): the plugin read
 * `event.message.content`, but `PluginHookMessageReceivedEvent` is a flat
 * object (`{ content, from, ... }`), so `message_received` never produced
 * feedback and the learned-rules store was never written despite the
 * persistence fix being live.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import plugin, { __resetForTests } from "../openclaw_plugin/index";

interface HookFn {
  (event: unknown, ctx?: unknown): Promise<void> | void;
}

interface Harness {
  tools: Map<string, { execute(callId: string, params: Record<string, unknown>): Promise<unknown> }>;
  hooks: Map<string, HookFn[]>;
  warn: string[];
}

function makeHarness(workspaceDir: string): Harness {
  const tools = new Map<string, any>();
  const hooks = new Map<string, HookFn[]>();
  const warn: string[] = [];

  const api = {
    pluginConfig: { workspaceDir, autoInject: true, autoLearn: true, topK: 10 },
    registerTool(tool: any) {
      tools.set(tool.name, tool);
    },
    on(name: string, fn: HookFn) {
      const list = hooks.get(name) ?? [];
      list.push(fn);
      hooks.set(name, list);
    },
    registerService() {},
    logger: { info() {}, error() {}, warn: (m: string) => warn.push(m) },
  };

  (plugin as any).register(api);
  return { tools, hooks, warn };
}

function payloadOf(result: unknown): any {
  const envelope = result as { content: Array<{ type: string; text: string }> };
  return JSON.parse(envelope.content[0].text);
}

async function fire(hooks: Map<string, HookFn[]>, name: string, event: unknown) {
  for (const fn of hooks.get(name) ?? []) await fn(event, {});
}

describe("claw-rl hooks — official event shape", () => {
  let dir: string;
  let harness: Harness;

  beforeEach(() => {
    __resetForTests();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "claw-rl-hooks-"));
    harness = makeHarness(dir);
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    __resetForTests();
  });

  it("registers 3 tools and the expected hooks", () => {
    expect([...harness.tools.keys()].sort()).toEqual([
      "rl_apply_policy",
      "rl_get_learned_rules",
      "rl_learning_status",
    ]);
    expect([...harness.hooks.keys()].sort()).toEqual([
      "message_received",
      "session_end",
      "session_start",
    ]);
  });

  // The actual regression: flat `{ content }` must drive learning.
  it("learns from a flat message_received event and writes the store", async () => {
    await fire(harness.hooks, "message_received", {
      content: "good job, thanks — that worked",
      from: "owner",
    });

    const status = payloadOf(await harness.tools.get("rl_learning_status")!.execute("id", {}));
    expect(status.totalFeedback).toBe(1);
    expect(status.successRate).toBe(1);
    expect(status.learnedRules).toBe(1);

    const file = path.join(dir, "learned-rules.json");
    expect(fs.existsSync(file)).toBe(true);
    const store = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(store.version).toBe(3);
    expect(store.rules).toHaveLength(1);
    // The task must come from event.content, not a fallback label.
    expect(store.rules[0].rule.content).toContain("good job, thanks");
  });

  it("classifies negative feedback from a flat event", async () => {
    await fire(harness.hooks, "message_received", { content: "that is wrong", from: "owner" });

    const status = payloadOf(await harness.tools.get("rl_learning_status")!.execute("id", {}));
    expect(status.totalFeedback).toBe(1);
    expect(status.successRate).toBe(0);
    expect(status.learnedRules).toBe(0);
  });

  it("still accepts the legacy nested { message: { content } } shape", async () => {
    await fire(harness.hooks, "message_received", {
      message: { content: "thanks, perfect" },
    });

    const status = payloadOf(await harness.tools.get("rl_learning_status")!.execute("id", {}));
    expect(status.totalFeedback).toBe(1);
    expect(status.learnedRules).toBe(1);
  });

  it("handles array content blocks in a flat event", async () => {
    await fire(harness.hooks, "message_received", {
      content: [
        { type: "text", text: "looks good" },
        { type: "text", text: "thanks" },
      ],
      from: "owner",
    });

    const status = payloadOf(await harness.tools.get("rl_learning_status")!.execute("id", {}));
    expect(status.totalFeedback).toBe(1);
  });

  it("ignores neutral messages", async () => {
    await fire(harness.hooks, "message_received", { content: "what time is it", from: "owner" });

    const status = payloadOf(await harness.tools.get("rl_learning_status")!.execute("id", {}));
    expect(status.totalFeedback).toBe(0);
    expect(fs.existsSync(path.join(dir, "learned-rules.json"))).toBe(false);
  });

  it("stays silent (no throw) when the logger.warn throws during persist failure", async () => {
    __resetForTests();
    const blocker = path.join(os.tmpdir(), `claw-rl-block-${Date.now()}`);
    fs.writeFileSync(blocker, "x");

    const tools = new Map<string, any>();
    const hooks = new Map<string, HookFn[]>();
    const api = {
      pluginConfig: {
        workspaceDir: path.join(blocker, "nested"),
        autoInject: true,
        autoLearn: true,
        topK: 10,
      },
      registerTool(tool: any) {
        tools.set(tool.name, tool);
      },
      on(name: string, fn: HookFn) {
        hooks.set(name, [...(hooks.get(name) ?? []), fn]);
      },
      registerService() {},
      logger: {
        info() {},
        error() {},
        warn() {
          throw new Error("logger exploded");
        },
      },
    };
    (plugin as any).register(api);

    await expect(
      fire(hooks, "message_received", { content: "thanks", from: "owner" }),
    ).resolves.not.toThrow();

    const result = await tools.get("rl_learning_status")!.execute("id", {});
    expect(payloadOf(result).totalFeedback).toBe(1);
  });
});
