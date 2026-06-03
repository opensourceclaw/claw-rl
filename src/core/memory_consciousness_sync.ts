/** claw-rl Memory-Consciousness Sync — TS migration */
export interface SyncRecord {
  id: string;
  from: "memory" | "consciousness";
  to: "memory" | "consciousness";
  content: string;
  score: number;
  timestamp: string;
}

export class MemoryConsciousnessSync {
  private records: SyncRecord[] = [];
  private syncCount = 0;

  /** Sync from memory to consciousness (recall) */
  recall(memoryContent: string, relevance: number): SyncRecord {
    return this.sync(memoryContent, relevance, "memory", "consciousness");
  }

  /** Sync from consciousness to memory (store) */
  store(consciousContent: string, importance: number): SyncRecord {
    return this.sync(consciousContent, importance, "consciousness", "memory");
  }

  private sync(content: string, score: number, from: SyncRecord["from"], to: SyncRecord["to"]): SyncRecord {
    const record: SyncRecord = {
      id: `sync-${++this.syncCount}`,
      from, to, content, score,
      timestamp: new Date().toISOString(),
    };
    this.records.push(record);
    return record;
  }

  /** Get recent sync activity */
  recent(limit = 20): SyncRecord[] { return this.records.slice(-limit); }

  /** Get sync direction stats */
  stats(): { recalls: number; stores: number } {
    return {
      recalls: this.records.filter((r) => r.from === "memory").length,
      stores: this.records.filter((r) => r.from === "consciousness").length,
    };
  }

  reset(): void { this.records = []; this.syncCount = 0; }
}
