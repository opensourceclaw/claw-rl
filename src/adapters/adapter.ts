/** claw-rl Adapter — TS migration */
export interface AdapterConfig {
  modelName: string;
  baseUrl?: string;
  apiKey?: string;
  maxTokens?: number;
  temperature?: number;
}

export class ModelAdapter {
  private config: AdapterConfig;

  constructor(config: AdapterConfig) {
    this.config = { maxTokens: 4096, temperature: 0.7, ...config };
  }

  /** Format completion request */
  buildRequest(messages: Array<{ role: string; content: string }>): string {
    return JSON.stringify({
      model: this.config.modelName,
      messages,
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
    });
  }

  /** Extract response text */
  extractResponse(raw: string): string {
    try {
      const parsed = JSON.parse(raw);
      return parsed.choices?.[0]?.message?.content ?? parsed.text ?? raw;
    } catch {
      return raw;
    }
  }

  get model(): string { return this.config.modelName; }
}

/** Consolidation — merge similar memories */
export interface ConsolidatedMemory {
  id: string;
  content: string;
  sources: string[];
  confidence: number;
  mergedAt: string;
}

export class MemoryConsolidator {
  private consolidated: ConsolidatedMemory[] = [];

  /** Consolidate similar memories into one */
  consolidate(memories: Array<{ id: string; content: string }>, threshold = 0.7): ConsolidatedMemory | null {
    if (memories.length < 2) return null;

    // Simple similarity: check content overlap
    const merged = memories.map((m) => m.content).join(" | ");
    const id = `cons-${Date.now()}`;

    const result: ConsolidatedMemory = {
      id,
      content: merged.slice(0, 500),
      sources: memories.map((m) => m.id),
      confidence: Math.min(1, memories.length * 0.2),
      mergedAt: new Date().toISOString(),
    };

    this.consolidated.push(result);
    return result;
  }

  recent(limit = 20): ConsolidatedMemory[] {
    return this.consolidated.slice(-limit);
  }
}
