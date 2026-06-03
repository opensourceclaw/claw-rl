/** claw-rl Knowledge Base — TS migration */
export interface KnowledgeEntry {
  id: string;
  key: string;
  value: string;
  confidence: number;
  source: string;
  createdAt: string;
  updatedAt: string;
  accessCount: number;
}

export class KnowledgeBase {
  private entries = new Map<string, KnowledgeEntry>();

  /** Store or update knowledge */
  set(key: string, value: string, confidence = 0.5, source = "rl"): KnowledgeEntry {
    const existing = this.entries.get(key);
    if (existing) {
      existing.value = value;
      existing.confidence = Math.max(existing.confidence, confidence);
      existing.updatedAt = new Date().toISOString();
      existing.accessCount++;
      return existing;
    }

    const entry: KnowledgeEntry = {
      id: `kb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      key, value, confidence, source,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      accessCount: 0,
    };
    this.entries.set(key, entry);
    return entry;
  }

  /** Retrieve knowledge by key */
  get(key: string): KnowledgeEntry | undefined {
    const entry = this.entries.get(key);
    if (entry) entry.accessCount++;
    return entry;
  }

  /** Search knowledge by partial key or value match */
  search(query: string): KnowledgeEntry[] {
    const lower = query.toLowerCase();
    return [...this.entries.values()].filter(
      (e) => e.key.toLowerCase().includes(lower) || e.value.toLowerCase().includes(lower)
    );
  }

  /** Top entries by confidence */
  top(limit = 10): KnowledgeEntry[] {
    return [...this.entries.values()]
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, limit);
  }

  get size(): number { return this.entries.size; }

  reset(): void { this.entries.clear(); }
}
