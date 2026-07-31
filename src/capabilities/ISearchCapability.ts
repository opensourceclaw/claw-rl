/**
 * claw-rl v6.0.0 — ISearchCapability Interface
 * Phase 2: Capability Layer
 */
import type { Document, QueryOptions, IndexOptions, QueryResult } from "./types/SearchTypes";

export interface ISearchCapability {
  /** Index a document for future search. */
  index(doc: Document, options?: IndexOptions): Promise<string>;

  /** Search indexed documents. */
  query(query: string, options?: QueryOptions): Promise<QueryResult[]>;

  /** Full-text search across all documents. */
  search(query: string, options?: QueryOptions): Promise<QueryResult[]>;

  /** Get autocomplete suggestions. */
  suggest(prefix: string, limit?: number): Promise<string[]>;

  /** Delete a document from the index. */
  deleteIndex(docId: string): Promise<boolean>;

  /** Get index statistics. */
  getStats(): Promise<{ totalDocuments: number; totalTokens: number; lastIndexedAt?: string }>;
}
