/**
 * claw-rl v6.0.0 — OPD Hint Extractor
 */

export interface ExtractedHint {
  content: string;
}

export interface OPDHintExtractor {
  extract(feedback: string): ExtractedHint | null;
}
