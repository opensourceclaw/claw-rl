/**
 * claw-rl v6.0.0 — ClawSearchCapability Implementation
 * Phase 2: In-memory search with TF-IDF-like scoring
 */
import type { ISearchCapability } from "../capabilities/ISearchCapability";
import type { Document, QueryOptions, IndexOptions, QueryResult } from "../capabilities/types/SearchTypes";

export class ClawSearchCapability implements ISearchCapability {
  private documents: Map<string, Document> = new Map();
  private termIndex: Map<string, Set<string>> = new Map(); // term → docIds
  private totalIndexed = 0;

  async index(doc: Document, options?: IndexOptions): Promise<string> {
    const id = doc.id || `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const docToIndex: Document = { ...doc, id, timestamp: doc.timestamp || new Date().toISOString() };

    if (this.documents.has(id) && !options?.overwrite) return id;

    // Remove old terms if overwriting
    if (this.documents.has(id)) this.removeFromIndex(id);

    // Add to inverted index
    const terms = this.tokenize(doc.content);
    for (const term of terms) {
      if (!this.termIndex.has(term)) this.termIndex.set(term, new Set());
      this.termIndex.get(term)!.add(id);
    }

    this.documents.set(id, docToIndex);
    this.totalIndexed++;
    return id;
  }

  async query(query: string, options?: QueryOptions): Promise<QueryResult[]> {
    return this.search(query, options);
  }

  async search(query: string, options?: QueryOptions): Promise<QueryResult[]> {
    const limit = options?.limit ?? 10;
    const threshold = options?.scoreThreshold ?? 0;
    const queryTerms = this.tokenize(query);
    const scores = new Map<string, number>();

    for (const term of queryTerms) {
      const docIds = this.termIndex.get(term);
      if (!docIds) continue;
      const idf = Math.log(this.documents.size / docIds.size + 1);
      for (const docId of docIds) {
        const tf = this.termFrequency(term, docId);
        scores.set(docId, (scores.get(docId) || 0) + tf * idf);
      }
    }

    const results: QueryResult[] = [];
    for (const [docId, score] of scores) {
      if (score < threshold) continue;
      const doc = this.documents.get(docId);
      if (!doc) continue;
      results.push({ documentId: docId, score: Math.round(score * 100) / 100, snippet: doc.content.slice(0, 200), metadata: doc.metadata });
    }

    return results.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  async suggest(prefix: string, limit = 5): Promise<string[]> {
    const lower = prefix.toLowerCase();
    const matches: string[] = [];
    for (const term of this.termIndex.keys()) {
      if (term.startsWith(lower)) matches.push(term);
    }
    return matches.slice(0, limit);
  }

  async deleteIndex(docId: string): Promise<boolean> {
    if (!this.documents.has(docId)) return false;
    this.removeFromIndex(docId);
    this.documents.delete(docId);
    return true;
  }

  async getStats() {
    return { totalDocuments: this.documents.size, totalTokens: this.termIndex.size, lastIndexedAt: this.documents.size > 0 ? new Date().toISOString() : undefined };
  }

  // ── Private ──────────────────────────────────────────────────────

  private tokenize(text: string): string[] {
    return text.toLowerCase().split(/[\s,.;:!?()]+/).filter(t => t.length > 1);
  }

  private termFrequency(term: string, docId: string): number {
    const doc = this.documents.get(docId);
    if (!doc) return 0;
    const terms = this.tokenize(doc.content);
    const count = terms.filter(t => t === term).length;
    return terms.length > 0 ? count / terms.length : 0;
  }

  private removeFromIndex(docId: string): void {
    for (const [, docIds] of this.termIndex) {
      docIds.delete(docId);
    }
  }
}
