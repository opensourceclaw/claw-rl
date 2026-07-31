/**
 * claw-rl v6.0.0 — Get Learned Rules (TypeScript)
 * Ported from skill/scripts/get_rules.py
 */

import type { LearningLoop } from "../core/learning_loop.js";

export interface Rule {
  priority: string;
  content: string;
  source: string;
}

export interface GetRulesOptions {
  topK?: number;
  context?: string;
  workspace?: string;
}

export async function getRules(
  learningLoop: LearningLoop,
  options: GetRulesOptions = {}
): Promise<Rule[]> {
  const topK = options.topK ?? 10;
  const rules = await learningLoop.getRules(topK, options.context);
  return rules.map((r: any) => ({
    priority: r.priority ?? "normal",
    content: r.content ?? "",
    source: r.source ?? "unknown",
  }));
}

export function formatRules(rules: Rule[]): string {
  if (rules.length === 0) return "No learned rules found";
  const lines = [`📚 Learned Rules (${rules.length}):`, ""];
  rules.forEach((rule, i) => {
    lines.push(`${i + 1}. [${rule.priority}] ${rule.content}`);
    lines.push(`   Source: ${rule.source}`);
    lines.push("");
  });
  return lines.join("\n");
}
