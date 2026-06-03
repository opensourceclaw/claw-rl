/** claw-rl rules: generator, validator, store, versioner */
export class RuleGenerator { generate(conditions: string[], action: string): { rule: string } { return { rule: `IF ${conditions.join(" AND ")} THEN ${action}` }; } }
export class RuleValidatorV2 { validate(rule: string): boolean { return rule.includes("IF") && rule.includes("THEN"); } }
export class RuleStore { private rules = new Map<string, string>(); set(id: string, rule: string): void { this.rules.set(id, rule); } get(id: string): string | undefined { return this.rules.get(id); } }
export class RuleVersioner { private versions = new Map<string, number>(); bump(id: string): number { const v = (this.versions.get(id) ?? 0) + 1; this.versions.set(id, v); return v; } }
