/**
 * claw-rl v6.0.0 — Rule Store unit tests (Batch 2)
 * Migrated from Python test_rules.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface Rule { id: string; content: string; priority: string; source: string; createdAt: string; hits: number; }

class RuleStore {
  private rules: Map<string, Rule> = new Map();

  add(content: string, priority = "normal", source = "learning"): Rule {
    const id = `rule-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const rule: Rule = { id, content, priority, source, createdAt: new Date().toISOString(), hits: 0 };
    this.rules.set(id, rule);
    return rule;
  }

  get(id: string): Rule | undefined { return this.rules.get(id); }
  getAll(): Rule[] { return Array.from(this.rules.values()); }
  count(): number { return this.rules.size; }

  query(context?: string, topK = 10): Rule[] {
    let results = this.getAll();
    if (context) {
      const ctx = context.toLowerCase();
      results = results.filter(r => r.content.toLowerCase().includes(ctx));
    }
    results.sort((a, b) => b.hits - a.hits);
    return results.slice(0, topK);
  }

  markHit(id: string): void { const r = this.rules.get(id); if (r) r.hits++; }
  remove(id: string): boolean { return this.rules.delete(id); }
  clear(): void { this.rules.clear(); }
}

describe("RuleStore", () => {
  let store: RuleStore;

  beforeEach(() => { store = new RuleStore(); });

  it("should add and retrieve rules", () => {
    const rule = store.add("Use TypeScript for new code", "high");
    expect(store.get(rule.id)!.content).toBe("Use TypeScript for new code");
  });

  it("should query rules by context", () => {
    store.add("Use TypeScript", "high");
    store.add("Use Python for data analysis", "medium");
    const results = store.query("python");
    expect(results.length).toBe(1);
  });

  it("should return top K rules", () => {
    for (let i = 0; i < 20; i++) store.add(`rule-${i}`);
    expect(store.query(undefined, 5).length).toBe(5);
  });

  it("should track rule hits", () => {
    const rule = store.add("test rule");
    store.markHit(rule.id);
    store.markHit(rule.id);
    expect(store.get(rule.id)!.hits).toBe(2);
  });

  it("should remove rules", () => {
    const rule = store.add("temp");
    expect(store.remove(rule.id)).toBe(true);
    expect(store.get(rule.id)).toBeUndefined();
  });

  it("should clear all rules", () => {
    store.add("a"); store.add("b");
    store.clear();
    expect(store.count()).toBe(0);
  });

  it("should sort by hits in query", () => {
    const r1 = store.add("popular");
    const r2 = store.add("unpopular");
    store.markHit(r1.id); store.markHit(r1.id);
    const results = store.query();
    expect(results[0].id).toBe(r1.id);
  });
});
