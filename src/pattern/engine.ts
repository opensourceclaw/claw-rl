// Copyright 2026 Peter Cheng
// Pattern Recognition Engine — recognizes patterns from historical memory (ADR-007).
// Ported from legacy Python (src/claw_rl/pattern/engine.py, v5.9.0).

import { TemporalPatternRecognizer } from "./temporal";
import { BehavioralPatternClusterer } from "./behavioral";
import { ContextualAssociationAnalyzer } from "./contextual";
import { AnomalyDetector } from "./anomaly";

export enum PatternType {
  TEMPORAL = "temporal",
  BEHAVIORAL = "behavioral",
  CONTEXTUAL = "contextual",
  ANOMALY = "anomaly",
}

export interface PatternEngineConfig {
  temporal?: Record<string, unknown>;
  behavioral?: Record<string, unknown>;
  contextual?: Record<string, unknown>;
  anomaly?: Record<string, unknown>;
}

export interface PatternMemory {
  id?: string;
  timestamp?: Date;
  content?: string;
  behavior?: string;
  context?: Record<string, unknown>;
  value?: number;
  [key: string]: unknown;
}

export interface PatternEngineResult {
  temporal: ReturnType<TemporalPatternRecognizer["recognize"]>;
  behavioral: ReturnType<BehavioralPatternClusterer["cluster"]>;
  contextual: ReturnType<ContextualAssociationAnalyzer["analyze"]>;
  anomaly: ReturnType<AnomalyDetector["detect"]>;
}

export class PatternRecognitionEngine {
  public temporal: TemporalPatternRecognizer;
  public behavioral: BehavioralPatternClusterer;
  public contextual: ContextualAssociationAnalyzer;
  public anomaly: AnomalyDetector;

  constructor(config: PatternEngineConfig = {}) {
    this.temporal = new TemporalPatternRecognizer(
      (config.temporal ?? {}) as { min_confidence?: number; min_frequency?: number },
    );
    this.behavioral = new BehavioralPatternClusterer(
      (config.behavioral ?? {}) as { min_confidence?: number; min_cluster_size?: number },
    );
    this.contextual = new ContextualAssociationAnalyzer(
      (config.contextual ?? {}) as {
        min_support?: number;
        min_confidence?: number;
        min_lift?: number;
        min_frequency?: number;
      },
    );
    this.anomaly = new AnomalyDetector(
      (config.anomaly ?? {}) as {
        zscore_threshold?: number;
        iqr_multiplier?: number;
        min_samples?: number;
        thresholds?: Record<string, { min?: number; max?: number }>;
      },
    );
  }

  recognize(
    memories: PatternMemory[],
    types: PatternType[] = [
      PatternType.TEMPORAL,
      PatternType.BEHAVIORAL,
      PatternType.CONTEXTUAL,
      PatternType.ANOMALY,
    ],
  ): PatternEngineResult {
    const result: PatternEngineResult = {
      temporal: [],
      behavioral: [],
      contextual: [],
      anomaly: [],
    };

    if (types.includes(PatternType.TEMPORAL)) {
      result.temporal = this.temporal.recognize(memories);
    }
    if (types.includes(PatternType.BEHAVIORAL)) {
      result.behavioral = this.behavioral.cluster(memories);
    }
    if (types.includes(PatternType.CONTEXTUAL)) {
      result.contextual = this.contextual.analyze(memories);
    }
    if (types.includes(PatternType.ANOMALY)) {
      result.anomaly = this.anomaly.detect(memories);
    }
    return result;
  }
}
