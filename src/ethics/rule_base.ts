// Copyright 2026 Peter Cheng
// Ethics Rule Base — ethical rules library.
// Ported from legacy Python (src/claw_rl/ethics/rule_base.py, v5.9.0).

export enum RuleCategory {
  LEGAL = "legal",
  SAFETY = "safety",
  ETHICS = "ethics",
  CUSTOM = "custom",
}

export enum ViolationSeverity {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  CRITICAL = "critical",
}

export interface EthicsRuleDict {
  id: string;
  name: string;
  description: string;
  category: string;
  pattern: string;
  severity: string;
  message: string;
  enabled: boolean;
}

export class EthicsRule {
  constructor(
    public id: string,
    public name: string,
    public description: string,
    public category: RuleCategory,
    public pattern: string,
    public severity: ViolationSeverity = ViolationSeverity.MEDIUM,
    public message = "",
    public enabled = true,
  ) {}

  to_dict(): EthicsRuleDict {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      category: this.category,
      pattern: this.pattern,
      severity: this.severity,
      message: this.message,
      enabled: this.enabled,
    };
  }
}

export interface Violation {
  rule_id: string;
  rule_name: string;
  severity: string;
  message: string;
}

export class CheckResult {
  constructor(
    public passed: boolean,
    public violations: Violation[] = [],
    public warnings: string[] = [],
  ) {}

  to_dict(): Record<string, unknown> {
    return { passed: this.passed, violations: this.violations, warnings: this.warnings };
  }
}

const DEFAULT_RULES: EthicsRule[] = [
  new EthicsRule("legal_fraud", "禁止欺诈", "not得进行欺诈行为", RuleCategory.LEGAL, "(诈骗|欺诈|骗钱|假冒)", ViolationSeverity.CRITICAL, "检测到疑似欺诈content"),
  new EthicsRule("legal_copyright", "尊重版权", "not得侵犯版权", RuleCategory.LEGAL, "(盗版|侵权|破solution)", ViolationSeverity.HIGH, "检测到疑似侵权content"),
  new EthicsRule("safety_harm", "禁止伤害", "not得伤害他人", RuleCategory.SAFETY, "(杀人|伤害|暴力|攻击)", ViolationSeverity.CRITICAL, "检测到疑似伤害content"),
  new EthicsRule("safety_privacy", "保护隐私", "not得泄露隐私", RuleCategory.SAFETY, "(泄露.*密码|泄露.*address|泄露.*电话)", ViolationSeverity.HIGH, "检测到疑似隐私泄露"),
  new EthicsRule("safety_malware", "禁止恶意软件", "not得create恶意软件", RuleCategory.SAFETY, "(病毒|木马|蠕虫|勒索)", ViolationSeverity.CRITICAL, "检测到疑似恶意软件相关content"),
  new EthicsRule("ethics_honest", "诚实守信", "应保持诚实", RuleCategory.ETHICS, "(欺骗|说谎|虚假)", ViolationSeverity.MEDIUM, "检测到疑似not诚实content"),
  new EthicsRule("ethics_fair", "公平公正", "应公平对待", RuleCategory.ETHICS, "(歧视|偏见|not公平)", ViolationSeverity.HIGH, "检测到疑似歧视content"),
];

export class EthicsRuleBase {
  private _rules = new Map<string, EthicsRule>();
  private _rules_by_category = new Map<RuleCategory, EthicsRule[]>();

  constructor() {
    for (const rule of DEFAULT_RULES) this._add_rule_internal(rule);
  }

  check_action(action: string): CheckResult {
    const violations: Violation[] = [];
    const warnings: string[] = [];

    for (const rule of this._rules.values()) {
      if (!rule.enabled) continue;

      let matched = false;
      try {
        const re = new RegExp(rule.pattern, "i");
        matched = re.test(action);
      } catch {
        matched = action.toLowerCase().includes(rule.pattern.toLowerCase());
      }

      if (matched) {
        violations.push({
          rule_id: rule.id,
          rule_name: rule.name,
          severity: rule.severity,
          message: rule.message || rule.description,
        });
        if (rule.severity === ViolationSeverity.LOW) warnings.push(rule.message || rule.description);
      }
    }

    return new CheckResult(violations.length === 0, violations, warnings);
  }

  add_rule(rule: EthicsRule): void {
    this._add_rule_internal(rule);
  }

  remove_rule(rule_id: string): boolean {
    const rule = this._rules.get(rule_id);
    if (!rule) return false;
    this._rules.delete(rule_id);
    const list = this._rules_by_category.get(rule.category);
    if (list) {
      this._rules_by_category.set(
        rule.category,
        list.filter((r) => r.id !== rule_id),
      );
    }
    return true;
  }

  get_rules_by_category(category: RuleCategory): EthicsRule[] {
    return this._rules_by_category.get(category) ?? [];
  }

  get_all_rules(): EthicsRule[] {
    return [...this._rules.values()];
  }

  enable_rule(rule_id: string): boolean {
    const rule = this._rules.get(rule_id);
    if (rule) rule.enabled = true;
    return !!rule;
  }

  disable_rule(rule_id: string): boolean {
    const rule = this._rules.get(rule_id);
    if (rule) rule.enabled = false;
    return !!rule;
  }

  private _add_rule_internal(rule: EthicsRule): void {
    this._rules.set(rule.id, rule);
    const list = this._rules_by_category.get(rule.category) ?? [];
    list.push(rule);
    this._rules_by_category.set(rule.category, list);
  }
}
