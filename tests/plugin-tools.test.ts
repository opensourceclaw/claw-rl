/**
 * claw-rl — openclaw tool registration tests (v1-TOOLS, modern registerTools interface)
 */
import { describe, it, expect, beforeEach } from "vitest";
import { registerTools, __resetForTests } from "../claw_rl_plugin/index";

interface RegisteredTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute(callId: string, params: Record<string, unknown>): Promise<unknown>;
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
    const result = await tool.execute("id-1", {});
    expect(result).toHaveProperty("learnedRules");
    expect(result).toHaveProperty("totalFeedback");
  });

  it("rl_get_learned_rules returns rules array", async () => {
    const tool = tools.get("rl_get_learned_rules")!;
    const result = await tool.execute("id-2", { top_k: 5 });
    expect(Array.isArray(result)).toBe(true);
  });

  it("rl_apply_policy suggests for a task", async () => {
    const tool = tools.get("rl_apply_policy")!;
    expect(tool.parameters).toHaveProperty("properties.task");
    const result = await tool.execute("id-3", { task: "write a test" });
    expect(result).not.toBeUndefined();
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
