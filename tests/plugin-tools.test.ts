/**
 * claw-rl — openclaw tool registration tests (v1-TOOLS)
 */
import { describe, it, expect, beforeEach } from "vitest";
import { RLPlugin, type OpenClawPluginApi, type OpenClawTool } from "../openclaw_plugin/index";

function collectApi(): { api: OpenClawPluginApi; tools: Map<string, OpenClawTool> } {
  const tools = new Map<string, OpenClawTool>();
  const api: OpenClawPluginApi = {
    registerTool(factory, opts) {
      const tool = factory(null);
      tools.set(tool.name, tool);
      if (opts?.names) expect(opts.names).toContain(tool.name);
    },
  };
  return { api, tools };
}

describe("RLPlugin tool registration", () => {
  let plugin: RLPlugin;
  let tools: Map<string, OpenClawTool>;

  beforeEach(async () => {
    plugin = new RLPlugin();
    const collected = collectApi();
    plugin.register(collected.api);
    tools = collected.tools;
    await plugin.initialize();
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
    expect(tool.parameters.required).toContain("task");
    const result = await tool.execute("id-3", { task: "write a test" });
    expect(result).not.toBeUndefined();
  });
});

describe("RLPlugin tool registration guards", () => {
  it("execute returns error before initialize", async () => {
    const plugin = new RLPlugin();
    const collected = collectApi();
    plugin.register(collected.api);
    const tool = collected.tools.get("rl_learning_status")!;
    const result = await tool.execute("id-1", {});
    expect(result).toEqual({ error: "RLPlugin not initialized" });
  });

  it("register can be called before initialize", () => {
    const plugin = new RLPlugin();
    const collected = collectApi();
    expect(() => plugin.register(collected.api)).not.toThrow();
  });
});
