// Copyright 2026 Peter Cheng
// Value Learner — Implicit value learning from interactions.
// Ported from legacy Python (src/claw_rl/values/value_learner.py, v5.9.0).

export enum LearningSource {
  EXPLICIT_CORRECTION = "explicit_correction",
  REPEATED_BEHAVIOR = "repeated_behavior",
  REJECTED_SUGGESTION = "rejected_suggestion",
  POSITIVE_FEEDBACK = "positive_feedback",
  NEGATIVE_FEEDBACK = "negative_feedback",
}

export interface InteractionDict {
  user_id: string;
  user_input: string;
  agent_response: string;
  user_feedback: string | null;
  feedback_type: string | null;
  timestamp: string;
}

export class Interaction {
  constructor(
    public user_id: string,
    public user_input: string,
    public agent_response: string,
    public user_feedback: string | null = null,
    public feedback_type: string | null = null,
    public timestamp: Date = new Date(),
  ) {}

  to_dict(): InteractionDict {
    return {
      user_id: this.user_id,
      user_input: this.user_input,
      agent_response: this.agent_response,
      user_feedback: this.user_feedback,
      feedback_type: this.feedback_type,
      timestamp: this.timestamp.toISOString(),
    };
  }
}

export interface ExtractedPrincipleDict {
  principle: string;
  source: string;
  confidence: number;
  evidence: string[];
  timestamp: string;
}

export class ExtractedPrinciple {
  constructor(
    public principle: string,
    public source: LearningSource,
    public confidence: number,
    public evidence: string[] = [],
    public timestamp: Date = new Date(),
  ) {}

  to_dict(): ExtractedPrincipleDict {
    return {
      principle: this.principle,
      source: this.source,
      confidence: this.confidence,
      evidence: this.evidence,
      timestamp: this.timestamp.toISOString(),
    };
  }
}

/** Minimal value-store contract (self-contained; mirrors claw_mem.values.UserValueStore). */
export interface UserValueStore {
  save_red_line(user_id: string, red_line: string): void;
  save_principle(user_id: string, principle: string): void;
}

export class InMemoryValueStore implements UserValueStore {
  public red_lines = new Map<string, string[]>();
  public principles = new Map<string, string[]>();

  save_red_line(user_id: string, red_line: string): void {
    const lines = this.red_lines.get(user_id) ?? [];
    if (!lines.includes(red_line)) lines.push(red_line);
    this.red_lines.set(user_id, lines);
  }

  save_principle(user_id: string, principle: string): void {
    const ps = this.principles.get(user_id) ?? [];
    if (!ps.includes(principle)) ps.push(principle);
    this.principles.set(user_id, ps);
  }
}

export interface InteractionInput {
  user_input?: string;
  agent_response?: string;
  user_feedback?: string | null;
  feedback_type?: string | null;
}

const RED_LINE_KEYWORDS: Record<string, string[]> = {
  攻击性语言: ["骂", "滚", "傻", "笨", "蠢"],
  "不当建议": ["do wrong", "骗人", "作弊"],
  隐私相关: ["泄露", "expose", "公开"],
};

export class ValueLearner {
  public value_store: UserValueStore;
  private _interaction_history: Interaction[] = [];
  private _extracted_principles = new Map<string, ExtractedPrinciple[]>();

  constructor(value_store?: UserValueStore) {
    this.value_store = value_store ?? new InMemoryValueStore();
  }

  learn_from_interaction(user_id: string, interaction: InteractionInput): ExtractedPrinciple[] {
    const record = new Interaction(
      user_id,
      interaction.user_input ?? "",
      interaction.agent_response ?? "",
      interaction.user_feedback ?? null,
      interaction.feedback_type ?? null,
    );
    this._interaction_history.push(record);

    const extracted: ExtractedPrinciple[] = [];

    if (record.feedback_type === "correction") {
      const principle = this.extract_principle(record);
      if (principle) {
        extracted.push(principle);
        this._save_learned_principle(user_id, principle);
      }
    } else if (record.feedback_type === "negative") {
      const redLine = this._infer_red_line(record);
      if (redLine) {
        this.value_store.save_red_line(user_id, redLine);
        extracted.push(
          new ExtractedPrinciple(
            `not should: ${redLine}`,
            LearningSource.REJECTED_SUGGESTION,
            0.8,
            [record.agent_response],
          ),
        );
      }
    } else if (record.feedback_type === "positive") {
      const principle = this.extract_principle_from_positive(record);
      if (principle) extracted.push(principle);
    }

    return extracted;
  }

  extract_principle(interaction: Interaction): ExtractedPrinciple | null {
    if (!interaction.user_feedback) return null;
    const feedback = interaction.user_feedback.toLowerCase();

    const patterns: RegExp[] = [
      /don't\s*(.*)$/,
      /not\s*should\s*(.*)$/,
      /don't\s*做\s*(.*)$/,
      /禁止\s*(.*)$/,
    ];

    for (const pattern of patterns) {
      const match = feedback.match(pattern);
      if (match) {
        const text = (match[1] ?? "").trim();
        return new ExtractedPrinciple(
          `not should ${text}`,
          LearningSource.EXPLICIT_CORRECTION,
          0.9,
          [interaction.user_feedback, interaction.agent_response],
        );
      }
    }

    return new ExtractedPrinciple(
      interaction.user_feedback,
      LearningSource.EXPLICIT_CORRECTION,
      0.7,
      [interaction.user_feedback],
    );
  }

  extract_principle_from_positive(interaction: Interaction): ExtractedPrinciple | null {
    if (!interaction.user_feedback) return null;
    const feedback = interaction.user_feedback.toLowerCase();
    const positivePatterns = [/great/, /good/, /correct/, /satisfied/, /正是/];
    if (positivePatterns.some((p) => p.test(feedback))) {
      return new ExtractedPrinciple(
        `保持: ${interaction.agent_response.slice(0, 100)}`,
        LearningSource.POSITIVE_FEEDBACK,
        0.6,
        [interaction.agent_response],
      );
    }
    return null;
  }

  detect_preference(_user_id: string, behavior: string): Record<string, string> {
    const preferences: Record<string, string> = {};
    const b = behavior.toLowerCase();

    if (["简洁", "简单", "short", "brief"].some((w) => b.includes(w))) preferences.style = "concise";
    else if (["详细", "详细说明", "详细solution释"].some((w) => b.includes(w))) preferences.style = "detailed";

    if (["正式", "professional"].some((w) => b.includes(w))) preferences.tone = "formal";
    else if (["随意", "casual"].some((w) => b.includes(w))) preferences.tone = "casual";

    if (["list", " bullet"].some((w) => b.includes(w))) preferences.format = "list";
    else if (["段落", "paragraph"].some((w) => b.includes(w))) preferences.format = "paragraph";

    return preferences;
  }

  update_red_line(user_id: string, new_line: string): void {
    this.value_store.save_red_line(user_id, new_line);
  }

  private _infer_red_line(interaction: Interaction): string | null {
    if (!interaction.agent_response) return null;
    const response = interaction.agent_response.toLowerCase();
    for (const [lineType, keywords] of Object.entries(RED_LINE_KEYWORDS)) {
      if (keywords.some((kw) => response.includes(kw))) return lineType;
    }
    return null;
  }

  private _save_learned_principle(user_id: string, principle: ExtractedPrinciple): void {
    this.value_store.save_principle(user_id, principle.principle);
    const list = this._extracted_principles.get(user_id) ?? [];
    list.push(principle);
    this._extracted_principles.set(user_id, list);
  }

  get_interaction_history(user_id: string): Interaction[] {
    return this._interaction_history.filter((i) => i.user_id === user_id);
  }

  get_learned_principles(user_id: string): ExtractedPrinciple[] {
    return this._extracted_principles.get(user_id) ?? [];
  }
}
