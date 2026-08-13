// Copyright 2026 Peter Cheng
// Behavioral Pattern Clustering — Group similar user behaviors.
// Ported from legacy Python (src/claw_rl/pattern/behavioral.py, v5.9.0).

export enum BehaviorType {
  INTERACTION = "interaction",
  COMMAND = "command",
  QUERY = "query",
  FEEDBACK = "feedback",
  NAVIGATION = "navigation",
}

export interface BehaviorFeatureDict {
  feature_id: string;
  feature_type: string;
  feature_value: number;
  metadata: Record<string, unknown>;
}

export class BehaviorFeature {
  constructor(
    public feature_id: string,
    public feature_type: string,
    public feature_value: number,
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): BehaviorFeatureDict {
    return {
      feature_id: this.feature_id,
      feature_type: this.feature_type,
      feature_value: this.feature_value,
      metadata: this.metadata,
    };
  }
}

export class BehaviorCluster {
  constructor(
    public cluster_id: string,
    public cluster_type: BehaviorType,
    public behaviors: string[],
    public centroid: number[],
    public cohesion: number,
    public separation: number,
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): Record<string, unknown> {
    return {
      cluster_id: this.cluster_id,
      cluster_type: this.cluster_type,
      behaviors: this.behaviors,
      centroid: this.centroid,
      cohesion: this.cohesion,
      separation: this.separation,
      metadata: this.metadata,
    };
  }

  is_significant(min_size = 3, min_cohesion = 0.5): boolean {
    return this.behaviors.length >= min_size && this.cohesion >= min_cohesion;
  }
}

export class BehavioralPattern {
  constructor(
    public pattern_id: string,
    public pattern_type: string,
    public clusters: BehaviorCluster[],
    public confidence: number,
    public frequency: number,
    public description: string,
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): Record<string, unknown> {
    return {
      pattern_id: this.pattern_id,
      pattern_type: this.pattern_type,
      clusters: this.clusters.map((c) => c.to_dict()),
      confidence: this.confidence,
      frequency: this.frequency,
      description: this.description,
      metadata: this.metadata,
    };
  }

  is_significant(min_confidence = 0.7, min_frequency = 3): boolean {
    return this.confidence >= min_confidence && this.frequency >= min_frequency;
  }
}

export interface BehaviorMemory {
  id?: string;
  behavior?: string;
  content?: string;
  [key: string]: unknown;
}

export class BehavioralPatternClusterer {
  private min_confidence: number;
  private min_cluster_size: number;
  private _total_processed = 0;
  private _patterns_found = 0;

  constructor(config: { min_confidence?: number; min_cluster_size?: number } = {}) {
    this.min_confidence = config.min_confidence ?? 0.7;
    this.min_cluster_size = config.min_cluster_size ?? 3;
  }

  cluster(memories: BehaviorMemory[], behavior_types?: BehaviorType[]): BehavioralPattern[] {
    const types = behavior_types ?? [
      BehaviorType.INTERACTION,
      BehaviorType.COMMAND,
      BehaviorType.QUERY,
      BehaviorType.FEEDBACK,
      BehaviorType.NAVIGATION,
    ];

    const patterns: BehavioralPattern[] = [];
    const groups = this._group_by_behavior(memories);

    for (const type of types) {
      const group = groups.get(type);
      if (group) patterns.push(...this._cluster_behavior_type(type, group));
    }

    this._total_processed += memories.length;
    this._patterns_found += patterns.length;
    return patterns;
  }

  private _group_by_behavior(memories: BehaviorMemory[]): Map<string, BehaviorMemory[]> {
    const groups = new Map<string, BehaviorMemory[]>();
    for (const memory of memories) {
      const behavior = memory.behavior ?? "unknown";
      const g = groups.get(behavior) ?? [];
      g.push(memory);
      groups.set(behavior, g);
    }
    return groups;
  }

  private _cluster_behavior_type(
    behavior_type: BehaviorType,
    memories: BehaviorMemory[],
  ): BehavioralPattern[] {
    const patterns: BehavioralPattern[] = [];
    if (memories.length < this.min_cluster_size) return patterns;

    const features = this._extract_features(memories);
    if (features.length === 0) return patterns;

    const clusters = this._kmeans_clustering(features, memories);
    if (clusters.length > 0) {
      const avgCohesion = clusters.reduce((a, c) => a + c.cohesion, 0) / clusters.length;
      patterns.push(
        new BehavioralPattern(
          `behavior_${behavior_type}_0`,
          `${behavior_type}_cluster`,
          clusters,
          avgCohesion,
          memories.length,
          `Clustered ${memories.length} ${behavior_type} behaviors into ${clusters.length} groups`,
          { behavior_type },
        ),
      );
    }
    return patterns;
  }

  private _extract_features(memories: BehaviorMemory[]): BehaviorFeature[] {
    return memories.map((memory) => {
      const feature_id = memory.id ?? "unknown";
      const content = memory.content ?? "";
      const contentLength = content.length;
      const wordCount = content.split(/\s+/).filter(Boolean).length;
      return new BehaviorFeature(feature_id, "content", contentLength, { word_count: wordCount });
    });
  }

  private _kmeans_clustering(
    features: BehaviorFeature[],
    memories: BehaviorMemory[],
  ): BehaviorCluster[] {
    const clusters: BehaviorCluster[] = [];
    if (features.length < this.min_cluster_size) return clusters;

    const valueGroups = new Map<number, { feature: BehaviorFeature; memory: BehaviorMemory }[]>();
    features.forEach((feature, i) => {
      const bucket = Math.floor(feature.feature_value / 100);
      const items = valueGroups.get(bucket) ?? [];
      items.push({ feature, memory: memories[i] });
      valueGroups.set(bucket, items);
    });

    for (const [bucket, items] of valueGroups.entries()) {
      if (items.length < this.min_cluster_size) continue;
      const behaviors = items.map((it) => it.memory.id ?? "unknown");
      const avgValue = items.reduce((a, it) => a + it.feature.feature_value, 0) / items.length;
      const distances = items.map((it) => Math.abs(it.feature.feature_value - avgValue));
      const avgDistance = distances.reduce((a, b) => a + b, 0) / distances.length;
      const cohesion = Math.min(1.0, 1.0 / (1.0 + avgDistance / 100));

      clusters.push(
        new BehaviorCluster(
          `cluster_${bucket}`,
          BehaviorType.INTERACTION,
          behaviors,
          [avgValue],
          cohesion,
          0.5,
          { bucket, avg_value: avgValue },
        ),
      );
    }
    return clusters;
  }

  get_statistics(): Record<string, number> {
    return { total_processed: this._total_processed, patterns_found: this._patterns_found };
  }
}
