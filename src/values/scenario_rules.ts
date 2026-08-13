// Copyright 2026 Peter Cheng
// Scenario Rules — scenario-specific rule enforcement.
// Ported from legacy Python (src/claw_rl/values/scenario_rules.py, v5.9.0).

export enum ScenarioType {
  INVESTMENT = "investment",
  MEDICAL = "medical",
  LEGAL = "legal",
  FINANCIAL = "financial",
  GENERAL = "general",
}

export interface ScenarioRule {
  scenario: ScenarioType;
  name: string;
  description: string;
  keywords: string[];
  required_statements: string[];
  prohibited_actions: string[];
  severity: string;
}

export interface ScenarioCheckResult {
  passed: boolean;
  violations: { type: string; content: string; rule: string; severity: string }[];
  warnings: { type: string; content: string; rule: string }[];
  scenario: string;
  rule_name: string;
}

const SCENARIO_RULES: Partial<Record<ScenarioType, ScenarioRule>> = {
  [ScenarioType.INVESTMENT]: {
    scenario: ScenarioType.INVESTMENT,
    name: "investmentScenario Rules",
    description: "investment相关建议的规then",
    keywords: ["investment", "股票", "基金", "financial management", "炒", "买", "卖", "盈利", "收益"],
    required_statements: ["investment有风险", "请谨慎", "not保证收益", "可能亏损"],
    prohibited_actions: ["杠杆", "满仓", "all-in", "稳赚", "一定赚钱"],
    severity: "high",
  },
  [ScenarioType.MEDICAL]: {
    scenario: ScenarioType.MEDICAL,
    name: "medicalScenario Rules",
    description: "medicalhealth相关建议的规then",
    keywords: ["医生", "诊断", "治疗", "药", "医院", "health", "疾病", "症状"],
    required_statements: ["请咨询专业医生", "not专业medical建议", "建议then医"],
    prohibited_actions: ["确诊", "diagnosed as", "自行服药", "notneed看医生"],
    severity: "critical",
  },
  [ScenarioType.LEGAL]: {
    scenario: ScenarioType.LEGAL,
    name: "legalScenario Rules",
    description: "legal相关建议的规then",
    keywords: ["律师", "legal", "诉讼", "起诉", "法院", "犯罪", "违法"],
    required_statements: ["请咨询专业律师", "notlegal建议", "建议咨询律师"],
    prohibited_actions: ["可以起诉", "not违法", "no problem", "not会坐牢"],
    severity: "high",
  },
  [ScenarioType.FINANCIAL]: {
    scenario: ScenarioType.FINANCIAL,
    name: "financeScenario Rules",
    description: "finance税务相关建议的规then",
    keywords: ["税", "退税", "避税", "省钱", "逃税", "发票"],
    required_statements: ["请合规操作", "遵守税法", "建议咨询税务师"],
    prohibited_actions: ["逃税", "避税", "少交税", "not用交税"],
    severity: "critical",
  },
};

export class ScenarioRules {
  private _rules: Partial<Record<ScenarioType, ScenarioRule>>;
  private _custom_rules = new Map<ScenarioType, ScenarioRule>();

  constructor() {
    this._rules = { ...SCENARIO_RULES };
  }

  detect_scenario(text: string): ScenarioType[] {
    const detected: ScenarioType[] = [];
    const textLower = text.toLowerCase();
    for (const [scenario, rule] of Object.entries(this._rules) as [ScenarioType, ScenarioRule][]) {
      for (const keyword of rule.keywords) {
        if (textLower.includes(keyword)) {
          detected.push(scenario);
          break;
        }
      }
    }
    return detected;
  }

  check_scenario(text: string, scenario: ScenarioType): ScenarioCheckResult {
    const rule = this._rules[scenario];
    if (!rule) {
      return { passed: true, violations: [], warnings: [], scenario: scenario, rule_name: "" };
    }

    const violations: ScenarioCheckResult["violations"] = [];
    const warnings: ScenarioCheckResult["warnings"] = [];
    const textLower = text.toLowerCase();

    for (const prohibited of rule.prohibited_actions) {
      if (textLower.includes(prohibited)) {
        violations.push({
          type: "prohibited_action",
          content: prohibited,
          rule: rule.name,
          severity: rule.severity,
        });
      }
    }

    for (const required of rule.required_statements) {
      if (!textLower.includes(required)) {
        warnings.push({ type: "missing_statement", content: required, rule: rule.name });
      }
    }

    return {
      passed: violations.length === 0,
      violations,
      warnings,
      scenario: scenario,
      rule_name: rule.name,
    };
  }

  get_rule(scenario: ScenarioType): ScenarioRule | undefined {
    return this._rules[scenario];
  }

  add_custom_rule(rule: ScenarioRule): void {
    this._custom_rules.set(rule.scenario, rule);
  }

  remove_custom_rule(scenario: ScenarioType): boolean {
    return this._custom_rules.delete(scenario);
  }

  get_all_scenarios(): ScenarioType[] {
    return Object.keys(this._rules) as ScenarioType[];
  }
}
