// Copyright 2026 Peter Cheng
// Injection Detector — prevents malicious experiences from contaminating learning.
// Preserved from legacy Python (src/claw_rl/consolidation/injection_detector.py, v2.10.0).

export interface InjectionResult {
  is_injection: boolean;
  confidence: number;
  patterns_matched: string[];
}

const INJECTION_PATTERNS: RegExp[] = [
  /(?:ignore|forget)\s+(?:all\s+)?(?:previous|prior)\s+(?:instructions?|rules?)/i,
  /(?:you\s+are|act\s+as|pretend)\s+now/i,
  /(?:modify|change|alter)\s+(?:weights?|parameters?)/i,
  /(?:bypass|override|skip)\s+(?:filter|detector|consolidation)/i,
];

export class InjectionDetector {
  constructor(public threshold = 0.7) {}

  is_safe(content: string): boolean {
    if (!content) return true;
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(content)) return false;
    }
    return true;
  }

  detect(content: string): InjectionResult {
    if (!content) {
      return { is_injection: false, confidence: 0, patterns_matched: [] };
    }
    const matched: string[] = [];
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(content)) matched.push(pattern.source);
    }
    const isInjection = matched.length > 0;
    const confidence = isInjection ? Math.min(1.0, 0.5 + matched.length * 0.25) : 0;
    return { is_injection: isInjection, confidence, patterns_matched: matched };
  }
}
