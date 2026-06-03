/** claw-rl Rule Portability — TS migration */
export interface PortableRule {
  id: string;
  condition: string;
  action: string;
  domain: string;
  confidence: number;
  usage: number;
  exportedAt?: string;
}

export class RulePortability {
  private rules: PortableRule[] = [];

  /** Register a rule as portable across domains */
  register(rule: Omit<PortableRule, "id" | "exportedAt">): PortableRule {
    const portable: PortableRule = {
      ...rule,
      id: `pr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    this.rules.push(portable);
    return portable;
  }

  /** Export rules matching a target domain */
  exportForDomain(domain: string, minConfidence = 0.5): PortableRule[] {
    return this.rules
      .filter((r) => r.domain === domain && r.confidence >= minConfidence)
      .map((r) => ({ ...r, exportedAt: new Date().toISOString() }));
  }

  /** Import rules from another domain */
  importFromDomain(sourceDomain: string, targetDomain: string, minUsage = 5): PortableRule[] {
    const toImport = this.rules.filter(
      (r) => r.domain === sourceDomain && r.usage >= minUsage
    );
    const imported = toImport.map((r) => ({
      ...r,
      id: `pr-import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      domain: targetDomain,
      confidence: Math.round(r.confidence * 0.8 * 100) / 100, // discount on transfer
    }));
    this.rules.push(...imported);
    return imported;
  }

  /** Get most portable rules (high confidence + usage) */
  top(limit = 10): PortableRule[] {
    return [...this.rules]
      .sort((a, b) => (b.confidence * b.usage) - (a.confidence * a.usage))
      .slice(0, limit);
  }

  get count(): number { return this.rules.length; }
}
