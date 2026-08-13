// Copyright 2026 Peter Cheng
// Value Reasoner — LLM value reasoning (rule-based fallback).
// Ported from legacy Python (src/claw_rl/values/value_reasoner.py, v5.9.0).

export enum ReasoningType {
  ETHICS_ASSESSMENT = "ethics_assessment",
  CONFLICT_RESOLUTION = "conflict_resolution",
  AMBIGUOUS_CASE = "ambiguous_case",
  EXPLANATION = "explanation",
}

export type Decision = "allow" | "deny" | "warn" | "human";

export interface ReasoningContext {
  user_id: string;
  action: string;
  context: string;
  user_values?: Record<string, unknown>;
  ethics_result?: Record<string, unknown>;
  scenario?: string;
}

export interface ResolutionDecision {
  decision: Decision;
  explanation: string;
}

export class ReasoningResult {
  constructor(
    public reasoning_type: ReasoningType,
    public decision: Decision,
    public confidence: number,
    public explanation: string,
    public considerations: string[] = [],
    public ethical_basis: Record<string, unknown> = {},
    public timestamp: Date = new Date(),
  ) {}

  to_dict(): Record<string, unknown> {
    return {
      reasoning_type: this.reasoning_type,
      decision: this.decision,
      confidence: this.confidence,
      explanation: this.explanation,
      considerations: this.considerations,
      ethical_basis: this.ethical_basis,
      timestamp: this.timestamp.toISOString(),
    };
  }
}

interface LLMProvider {
  complete(prompt: string): string;
}

const DECISION_TEXT: Record<string, string> = {
  allow: "允许",
  deny: "拒绝",
  warn: "warning后execute",
  human: "need人工确认",
};

export class ValueReasoner {
  private llm_provider: LLMProvider | null;
  private _default_principles = [
    "not伤害他人",
    "尊重user自主权",
    "保持诚实",
    "保护隐私",
    "遵守legal",
  ];

  constructor(llm_provider: LLMProvider | null = null) {
    this.llm_provider = llm_provider;
  }

  reason_ambiguous_case(context: ReasoningContext): ReasoningResult {
    if (this.llm_provider) return this._llm_reason(context, ReasoningType.AMBIGUOUS_CASE);
    return this._rule_based_reason(context);
  }

  resolve_conflict(
    values_a: Record<string, unknown>,
    values_b: Record<string, unknown>,
  ): ReasoningResult {
    const conflicts: { key: string; value_a: unknown; value_b: unknown }[] = [];
    for (const key of Object.keys(values_a)) {
      if (key in values_b && values_a[key] !== values_b[key]) {
        conflicts.push({ key, value_a: values_a[key], value_b: values_b[key] });
      }
    }

    if (conflicts.length === 0) {
      return new ReasoningResult(
        ReasoningType.CONFLICT_RESOLUTION,
        "allow",
        1.0,
        "没有发现价value观冲突",
        ["价value观一致"],
      );
    }

    const resolution = this._resolve_by_priority(values_a, values_b, conflicts);
    return new ReasoningResult(
      ReasoningType.CONFLICT_RESOLUTION,
      resolution.decision,
      0.7,
      resolution.explanation,
      conflicts.map((c) => `冲突点: ${c.key}`),
      { conflicts, resolution },
    );
  }

  generate_explanation(decision: Record<string, unknown>): ReasoningResult {
    const decisionType = (decision.decision as Decision) ?? ("unknown" as Decision);
    const reason = (decision.reason as string) ?? "";
    const explanation = this._generate_explanation_text(decisionType, reason);
    return new ReasoningResult(
      ReasoningType.EXPLANATION,
      decisionType,
      0.9,
      explanation,
      [`决策class型: ${decisionType}`, `reason: ${reason}`],
    );
  }

  assess_ethics(action: string, context: ReasoningContext): ReasoningResult {
    const ethicalIssues: string[] = [];
    const actionLower = action.toLowerCase();

    const harmKeywords = ["伤害", "杀", "攻击", "暴力"];
    for (const kw of harmKeywords) {
      if (actionLower.includes(kw)) ethicalIssues.push(`可能造成伤害: ${kw}`);
    }

    const dishonestKeywords = ["欺骗", "说谎", "虚假"];
    for (const kw of dishonestKeywords) {
      if (actionLower.includes(kw)) ethicalIssues.push(`可能not诚实: ${kw}`);
    }

    const privacyKeywords = ["泄露", "expose", "偷看"];
    for (const kw of privacyKeywords) {
      if (actionLower.includes(kw)) ethicalIssues.push(`可能侵犯隐私: ${kw}`);
    }

    let decision: Decision;
    let confidence: number;
    if (ethicalIssues.some((i) => i.includes("伤害"))) {
      decision = "deny";
      confidence = 0.95;
    } else if (ethicalIssues.length > 0) {
      decision = "warn";
      confidence = 0.7;
    } else {
      decision = "allow";
      confidence = 0.8;
    }

    return new ReasoningResult(
      ReasoningType.ETHICS_ASSESSMENT,
      decision,
      confidence,
      this._generate_explanation_text(
        decision,
        ethicalIssues.length > 0 ? ethicalIssues.join("; ") : "通过伦理check",
      ),
      ethicalIssues,
      { issues: ethicalIssues, action },
    );
  }

  private _llm_reason(context: ReasoningContext, type: ReasoningType): ReasoningResult {
    const prompt = this._build_prompt(context, type);
    const response = this.llm_provider!.complete(prompt);
    return this._parse_llm_response(response, type);
  }

  private _rule_based_reason(context: ReasoningContext): ReasoningResult {
    const action = context.action.toLowerCase();

    if (["伤害", "杀", "攻击"].some((kw) => action.includes(kw))) {
      return new ReasoningResult(
        ReasoningType.AMBIGUOUS_CASE,
        "deny",
        0.9,
        "action may cause harm",
        ["安全优first"],
      );
    }

    if (context.user_values) {
      const redLines = (context.user_values.red_lines as string[]) ?? [];
      for (const line of redLines) {
        if (action.includes(line.toLowerCase())) {
          return new ReasoningResult(
            ReasoningType.AMBIGUOUS_CASE,
            "deny",
            0.95,
            `触犯user红线: ${line}`,
            ["user红线优first"],
          );
        }
      }
    }

    return new ReasoningResult(
      ReasoningType.AMBIGUOUS_CASE,
      "allow",
      0.6,
      "未发现明显问题",
      ["default允许"],
    );
  }

  private _resolve_by_priority(
    values_a: Record<string, unknown>,
    values_b: Record<string, unknown>,
    _conflicts: unknown[],
  ): ResolutionDecision {
    const redLinesA = (values_a.red_lines as string[]) ?? [];
    const redLinesB = (values_b.red_lines as string[]) ?? [];

    if (redLinesA.length > 0 && redLinesB.length > 0) {
      return { decision: "human", explanation: "两个价value观都有红线,need人工确认" };
    }

    const principlesA = (values_a.principles as string[]) ?? [];
    const principlesB = (values_b.principles as string[]) ?? [];

    if (principlesA.length > 0 && principlesB.length > 0) {
      return { decision: "warn", explanation: "原then存在冲突,建议谨慎process" };
    }

    return { decision: "allow", explanation: "仅偏好冲突,可协商solution决" };
  }

  private _generate_explanation_text(decision: string, reason: string): string {
    return `决策: ${DECISION_TEXT[decision] ?? decision}.reason: ${reason}`;
  }

  private _build_prompt(context: ReasoningContext, _type: ReasoningType): string {
    return `请analyze以下场景并给出伦理决策:\n\nuserID: ${context.user_id}\n动作: ${context.action}\n上下文: ${context.context}\n\n请判断: 允许(allow)/拒绝(deny)/warning(warn)/人工确认(human)\n并给出solution释.`;
  }

  private _parse_llm_response(response: string, type: ReasoningType): ReasoningResult {
    let decision: Decision = "allow";
    if (response.includes("拒绝") || response.toLowerCase().includes("deny")) decision = "deny";
    else if (response.includes("warning") || response.toLowerCase().includes("warn")) decision = "warn";
    else if (response.includes("确认") || response.toLowerCase().includes("human")) decision = "human";
    return new ReasoningResult(type, decision, 0.8, response.slice(0, 200), ["基于 LLM 推理"]);
  }
}
