/**
 * claw-rl v6.0.0 — Search Type Definitions
 */

export interface Document {
  id: string;
  content: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
}

export interface QueryOptions {
  limit?: number;
  scoreThreshold?: number;
  filter?: Record<string, unknown>;
}

export interface IndexOptions {
  overwrite?: boolean;
  metadata?: Record<string, unknown>;
}

export interface QueryResult {
  documentId: string;
  score: number;
  snippet: string;
  metadata?: Record<string, unknown>;
}
