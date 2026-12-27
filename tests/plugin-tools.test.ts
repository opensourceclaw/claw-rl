/**
 * claw-rl — openclaw tool registration tests (v1-TOOLS, modern registerTools interface)
 */
import { describe, it, expect, beforeEach } from "vitest";
import { registerTools, __resetForTests } from "../openclaw_plugin/index";

interface RegisteredTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute(callId: string, params: Record<string, unknown>): Promise<unknown>;
}

/** Unwrap the MCP content envelope the host requires from every tool result. */
function payloadOf(result: unknown): any {
  const envelope = result as { content?: Array<{ type?: string; text?: string }> };
  expect(Array.isArray(envelope.content), "result.content must be an array").toBe(true);
  expect(envelope.content![0]?.type).toBe("text");
  expect(typeof envelope.content![0]?.text).toBe("string");
  return JSON.parse(envelope.content![0]!.text!);
}

function collectApi(): { api: { registerTool(tool: RegisteredTool): void }; tools: Map<string, RegisteredTool> } {
  const tools = new Map<string, RegisteredTool>();
  const api = {
    registerTool(tool: RegisteredTool) {
      tools.set(tool.name, tool);
    },
  };
  return { api, tools };
}

describe("claw-rl tool registration", () => {
  let tools: Map<string, RegisteredTool>;

  beforeEach(() => {
    __resetForTests();
    const collected = collectApi();
    registerTools(collected.api);
    tools = collected.tools;
  });

  it("registers exactly 3 tools", () => {
    expect([...tools.keys()].sort()).toEqual([
      "rl_apply_policy",
      "rl_get_learned_rules",
      "rl_learning_status",
    ]);
  });

  it("rl_learning_status returns engine state", async () => {
    const tool = tools.get("rl_learning_status")!;
    const result = payloadOf(await tool.execute("id-1", {}));
    expect(result).toHaveProperty("learnedRules");
    expect(result).toHaveProperty("totalFeedback");
  });

  it("rl_get_learned_rules returns rules array", async () => {
    const tool = tools.get("rl_get_learned_rules")!;
    const result = payloadOf(await tool.execute("id-2", { top_k: 5 }));
    expect(Array.isArray(result)).toBe(true);
  });

  it("rl_apply_policy suggests for a task", async () => {
    const tool = tools.get("rl_apply_policy")!;
    expect(tool.parameters).toHaveProperty("properties.task");
    const result = payloadOf(await tool.execute("id-3", { task: "write a test" }));
    expect(result).not.toBeUndefined();
  });

  it("every execute returns MCP content blocks (host marshalling contract)", async () => {
    const calls: Array<[string, Record<string, unknown>]> = [
      ["rl_learning_status", {}],
      ["rl_get_learned_rules", { top_k: 3 }],
      ["rl_apply_policy", { task: "contract check" }],
    ];
    for (const [name, params] of calls) {
      const tool = tools.get(name)!;
      const envelope = (await tool.execute("shape", params)) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      expect(Array.isArray(envelope.content), `${name}.content`).toBe(true);
      expect(envelope.content![0].type).toBe("text");
      expect(() => JSON.parse(envelope.content![0].text!)).not.toThrow();
    }
  });
});

describe("claw-rl tool registration guards", () => {
  it("__resetForTests isolates engine state between registrations", () => {
    __resetForTests();
    const { api, tools } = collectApi();
    registerTools(api);
    expect(tools.size).toBe(3);
    __resetForTests();
    expect(registerTools(collectApi().api)).toBeUndefined();
  });
});
