/**
 * claw-rl v6.4.0 — OpenClaw Plugin Entry Point
 *
 * Standardized OpenClaw Plugin interface for the RL Module.
 * Wraps RuleEngine for learning status / rules / policy operations.
 */

import { RuleEngine } from "../dist/rules/rule_engine.js";

// ── Plugin Interface Types ──────────────────────────────────────────────

export interface OpenClawTool {
  name: string;
  description: string;
  parameters: { type: string; properties: Record<string, unknown>; required?: string[] };
  execute(callId: string, params: Record<string, unknown>): Promise<unknown>;
}

export interface OpenClawPluginApi {
  registerTool(factory: (ctx: unknown) => OpenClawTool, opts?: { names: string[] }): void;
}

// ── RLPlugin Implementation ─────────────────────────────────────────────

export class RLPlugin {
  readonly id = "claw-rl";
  readonly version = "6.5.0";
  readonly kind = "rl";

  private engine: RuleEngine;
  private initialized = false;

  constructor() {
    this.engine = new RuleEngine();
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async shutdown(): Promise<void> {
    this.initialized = false;
  }

  register(api: OpenClawPluginApi): void {
    api.registerTool(
      () => ({
        name: "rl_learning_status",
        description: "Get the current RL learning system status",
        parameters: { type: "object", properties: {} },
        execute: async (_callId: string): Promise<unknown> => {
          if (!this.initialized) return { error: "RLPlugin not initialized" };
          return this.engine.state;
        },
      }),
      { names: ["rl_learning_status"] },
    );

    api.registerTool(
      () => ({
        name: "rl_get_learned_rules",
        description: "Get learned rules for context injection",
        parameters: {
          type: "object",
          properties: {
            top_k: { type: "number", description: "Max rules to return (default 10)" },
            context: { type: "string", description: "Context to rank rules against" },
          },
        },
        execute: async (_callId: string, params: Record<string, unknown>): Promise<unknown> => {
          if (!this.initialized) return { error: "RLPlugin not initialized" };
          const topK = typeof params.top_k === "number" ? params.top_k : 10;
          const context = typeof params.context === "string" ? { context: params.context } : undefined;
          return this.engine.getLearnedRules(topK, context);
        },
      }),
      { names: ["rl_get_learned_rules"] },
    );

    api.registerTool(
      () => ({
        name: "rl_apply_policy",
        description: "Suggest the best policy/action for a given task",
        parameters: {
          type: "object",
          properties: { task: { type: "string", description: "Task to apply policy to" } },
          required: ["task"],
        },
        execute: async (_callId: string, params: Record<string, unknown>): Promise<unknown> => {
          if (!this.initialized) return { error: "RLPlugin not initialized" };
          return this.engine.suggest(String(params.task));
        },
      }),
      { names: ["rl_apply_policy"] },
    );
  }
}

export default RLPlugin;
