// Copyright 2026 Peter Cheng
// Contextual Association Analysis — Find relationships between context and behavior.
// Ported from legacy Python (src/claw_rl/pattern/contextual.py, v5.9.0).

export enum AssociationType {
  CAUSAL = "causal",
  CORRELATIONAL = "correlational",
  TEMPORAL = "temporal",
  CONTEXTUAL = "contextual",
  SEQUENTIAL = "sequential",
}

export enum ContextType {
  TIME = "time",
  LOCATION = "location",
  USER = "user",
  TOPIC = "topic",
  EMOTION = "emotion",
  TASK = "task",
}

export class Context {
  constructor(
    public context_id: string,
    public context_type: ContextType,
    public context_value: string,
    public confidence = 1.0,
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): Record<string, unknown> {
    return {
      context_id: this.context_id,
      context_type: this.context_type,
      context_value: this.context_value,
      confidence: this.confidence,
      metadata: this.metadata,
    };
  }

  matches(other: Context, threshold = 0.8): boolean {
    if (this.context_type !== other.context_type) return false;
    return this.context_value === other.context_value && this.confidence >= threshold;
  }
}

export class AssociationRule {
  constructor(
    public rule_id: string,
    public association_type: AssociationType,
    public antecedent: string[],
    public consequent: string[],
    public support: number,
    public confidence: number,
    public lift: number,
    public contexts: Context[] = [],
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): Record<string, unknown> {
    return {
      rule_id: this.rule_id,
      association_type: this.association_type,
      antecedent: this.antecedent,
      consequent: this.consequent,
      support: this.support,
      confidence: this.confidence,
      lift: this.lift,
      contexts: this.contexts.map((c) => c.to_dict()),
      metadata: this.metadata,
    };
  }

  is_significant(min_support = 0.1, min_confidence = 0.7, min_lift = 1.0): boolean {
    return this.support >= min_support && this.confidence >= min_confidence && this.lift >= min_lift;
  }
}

export class ContextualPattern {
  constructor(
    public pattern_id: string,
    public contexts: Context[],
    public associations: AssociationRule[],
    public confidence: number,
    public frequency: number,
    public description: string,
    public metadata: Record<string, unknown> = {},
  ) {}

  is_significant(min_confidence = 0.7, min_frequency = 3): boolean {
    return this.confidence >= min_confidence && this.frequency >= min_frequency;
  }
}

export interface ContextualMemory {
  id?: string;
  behavior?: string;
  context?: Record<string, unknown>;
  timestamp?: Date;
  [key: string]: unknown;
}

export class ContextualAssociationAnalyzer {
  private min_support: number;
  private min_confidence: number;
  private min_lift: number;
  private min_frequency: number;
  private _total_processed = 0;
  private _patterns_found = 0;

  constructor(
    config: {
      min_support?: number;
      min_confidence?: number;
      min_lift?: number;
      min_frequency?: number;
    } = {},
  ) {
    this.min_support = config.min_support ?? 0.1;
    this.min_confidence = config.min_confidence ?? 0.7;
    this.min_lift = config.min_lift ?? 1.0;
    this.min_frequency = config.min_frequency ?? 3;
  }

  analyze(memories: ContextualMemory[], context_types?: ContextType[]): ContextualPattern[] {
    const types = context_types ?? [
      ContextType.TIME,
      ContextType.LOCATION,
      ContextType.USER,
      ContextType.TOPIC,
      ContextType.EMOTION,
      ContextType.TASK,
    ];

    const patterns: ContextualPattern[] = [];
    const contexts = this._extract_contexts(memories, types);
    const associations = this._mine_associations(memories, contexts);

    if (associations.length > 0) {
      patterns.push(
        new ContextualPattern(
          "contextual_0",
          contexts.slice(0, 10),
          associations,
          associations.reduce((a, r) => a + r.confidence, 0) / associations.length,
          memories.length,
          `Found ${associations.length} associations in ${memories.length} memories`,
        ),
      );
    }

    this._total_processed += memories.length;
    this._patterns_found += patterns.length;
    return patterns;
  }

  private _extract_contexts(memories: ContextualMemory[], types: ContextType[]): Context[] {
    const contexts: Context[] = [];
    memories.forEach((memory, i) => {
      const mc = memory.context ?? {};
      for (const type of types) {
        const key = type as string;
        if (key in mc) {
          contexts.push(
            new Context(`context_${i}_${key}`, type, String(mc[key]), 1.0, {
              memory_id: memory.id ?? "unknown",
            }),
          );
        }
      }
    });
    return contexts;
  }

  private _mine_associations(
    memories: ContextualMemory[],
    contexts: Context[],
  ): AssociationRule[] {
    const associations: AssociationRule[] = [];
    if (memories.length < this.min_frequency) return associations;

    const contextGroups = new Map<string, Context[]>();
    for (const c of contexts) {
      const key = `${c.context_type}::${c.context_value}`;
      const g = contextGroups.get(key) ?? [];
      g.push(c);
      contextGroups.set(key, g);
    }

    const behaviorGroups = new Map<string, ContextualMemory[]>();
    for (const memory of memories) {
      const behavior = memory.behavior ?? "unknown";
      const mc = memory.context ?? {};
      for (const [key, value] of Object.entries(mc)) {
        const gk = `${key}::${String(value)}::${behavior}`;
        const g = behaviorGroups.get(gk) ?? [];
        g.push(memory);
        behaviorGroups.set(gk, g);
      }
    }

    const total = memories.length;
    let ruleId = 0;

    for (const [gk, group] of behaviorGroups.entries()) {
      if (group.length < this.min_frequency) continue;
      const [contextType, contextValue, behavior] = gk.split("::");
      const support = group.length / total;

      const contextCount = contextGroups.get(`${contextType}::${contextValue}`)?.length ?? 0;
      const confidence = group.length / Math.max(contextCount, 1);

      const behaviorCount = memories.filter((m) => (m.behavior ?? "unknown") === behavior).length;
      const behaviorProb = behaviorCount / total;
      const lift = confidence / Math.max(behaviorProb, 0.001);

      const rule = new AssociationRule(
        `rule_${ruleId++}`,
        AssociationType.CONTEXTUAL,
        [`${contextType}=${contextValue}`],
        [behavior],
        support,
        confidence,
        lift,
        [],
        { context_type: contextType, context_value: contextValue, behavior },
      );

      if (rule.is_significant(this.min_support, this.min_confidence, this.min_lift)) {
        associations.push(rule);
      }
    }
    return associations;
  }

  find_causal_relationships(memories: ContextualMemory[]): AssociationRule[] {
    const causalRules: AssociationRule[] = [];
    if (memories.length < this.min_frequency) return causalRules;

    const sorted = [...memories].sort((a, b) => {
      return (a.timestamp?.getTime() ?? 0) - (b.timestamp?.getTime() ?? 0);
    });

    const sequencePairs = new Map<string, number>();
    for (let i = 0; i < sorted.length - 1; i++) {
      const cur = sorted[i].behavior ?? "unknown";
      const next = sorted[i + 1].behavior ?? "unknown";
      if (cur !== next) {
        const key = `${cur}\u0000${next}`;
        sequencePairs.set(key, (sequencePairs.get(key) ?? 0) + 1);
      }
    }

    const totalPairs = [...sequencePairs.values()].reduce((a, b) => a + b, 0);
    let ruleId = 0;
    for (const [key, count] of sequencePairs.entries()) {
      if (count < this.min_frequency) continue;
      const [cause, effect] = key.split("\u0000");
      const support = count / totalPairs;
      const confidence = count / Math.max(totalPairs, 1);
      causalRules.push(
        new AssociationRule(
          `causal_${ruleId++}`,
          AssociationType.CAUSAL,
          [cause],
          [effect],
          support,
          confidence,
          confidence,
          [],
          { cause, effect, count },
        ),
      );
    }
    return causalRules;
  }

  get_statistics(): Record<string, number> {
    return { total_processed: this._total_processed, patterns_found: this._patterns_found };
  }
}
