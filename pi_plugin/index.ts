/**
 * claw-rl v1.x — pi agent Runtime Plugin Entry
 *
 * Wraps the 3 RL tools as pi agent AgentTool definitions.
 * Executes via RuleEngine (src source, not dist — pi_plugin is source-level).
 */

import type { AgentTool, AgentToolResult } from "@earendil-works/pi-agent-core";
import { Type } from "@sinclair/typebox";
import { RuleEngine } from "../src/rules/rule_engine";

const engine = new RuleEngine();

// ── Run helper ───────────────────────────────────────────────────────────
async function run<T>(fn: () => T): Promise<AgentToolResult<T>> {
  try {
    const result = fn();
    return { content: [{ type: "text", text: JSON.stringify(result ?? {}) }], details: {} as T };
  } catch (e) {
    return {
      content: [{ type: "text", text: JSON.stringify({ error: String(e) }) }],
      details: {} as T,
    };
  }
}

// ── Tool definitions ─────────────────────────────────────────────────────

export const rlTools: AgentTool[] = [
  {
    name: "rl_learning_status",
    label: "RL Learning Status",
    description: "Get current RL learning status (feedback count, success rate, learned rules)",
    parameters: Type.Object({}),
    execute: async (id) =>
      run(() => {
        const s = engine.state;
        return {
          totalFeedback: s.totalFeedback,
          successRate: s.successRate,
          learnedRules: s.learnedRules,
          lastLearnAt: s.lastLearnAt,
        };
      }),
  },
  {
    name: "rl_get_learned_rules",
    label: "RL Get Learned Rules",
    description: "Get top-k learned rules, optionally filtered by context",
    parameters: Type.Object({
      top_k: Type.Optional(Type.Number({ description: "Max rules to return (default 10)" })),
      context: Type.Optional(Type.Object({}, { description: "Optional context filter" })),
    }),
    execute: async (id, params) =>
      run(() => {
        const p = params as { top_k?: number; context?: Record<string, unknown> };
        return engine.getLearnedRules(p.top_k ?? 10, p.context);
      }),
  },
  {
    name: "rl_apply_policy",
    label: "RL Apply Policy",
    description: "Suggest a strategy/policy for a given task based on learned rules",
    parameters: Type.Object({
      task: Type.String({ description: "Task description" }),
    }),
    execute: async (id, params) =>
      run(() => {
        const p = params as { task: string };
        return engine.suggest(p.task);
      }),
  },
];

export default rlTools;
