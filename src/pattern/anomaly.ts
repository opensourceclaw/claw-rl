// Copyright 2026 Peter Cheng
// Anomaly Detection — Identify unusual patterns.
// Ported from legacy Python (src/claw_rl/pattern/anomaly.py, v5.9.0).

export enum AnomalySeverity {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  CRITICAL = "critical",
}

export enum AnomalyCategory {
  STATISTICAL = "statistical",
  BEHAVIORAL = "behavioral",
  TEMPORAL = "temporal",
  CONTEXTUAL = "contextual",
  FREQUENCY = "frequency",
}

export class AnomalyScore {
  constructor(
    public score: number,
    public category: AnomalyCategory,
    public severity: AnomalySeverity,
    public explanation: string,
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): Record<string, unknown> {
    return {
      score: this.score,
      category: this.category,
      severity: this.severity,
      explanation: this.explanation,
      metadata: this.metadata,
    };
  }

  is_anomaly(threshold = 0.7): boolean {
    return this.score >= threshold;
  }
}

export class AnomalyAlert {
  constructor(
    public alert_id: string,
    public memory_id: string,
    public anomaly_score: AnomalyScore,
    public detected_at: Date,
    public context: Record<string, unknown> = {},
    public resolved = false,
    public resolved_at: Date | null = null,
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): Record<string, unknown> {
    return {
      alert_id: this.alert_id,
      memory_id: this.memory_id,
      anomaly_score: this.anomaly_score.to_dict(),
      detected_at: this.detected_at.toISOString(),
      context: this.context,
      resolved: this.resolved,
      resolved_at: this.resolved_at ? this.resolved_at.toISOString() : null,
      metadata: this.metadata,
    };
  }

  resolve(): void {
    this.resolved = true;
    this.resolved_at = new Date();
  }
}

export interface AnomalyMemory {
  id?: string;
  value?: number;
  score?: number;
  count?: number;
  amount?: number;
  metric?: number;
  content?: string;
  behavior?: string;
  [key: string]: unknown;
}

export interface AnomalyDetectorConfig {
  zscore_threshold?: number;
  iqr_multiplier?: number;
  anomaly_threshold?: number;
  min_samples?: number;
  thresholds?: Record<string, { min?: number; max?: number }>;
}

export class AnomalyDetector {
  private zscore_threshold: number;
  private iqr_multiplier: number;
  private min_samples: number;
  private thresholds: Record<string, { min?: number; max?: number }>;
  private _total_processed = 0;
  private _total_anomalies = 0;
  private _alerts: AnomalyAlert[] = [];

  constructor(config: AnomalyDetectorConfig = {}) {
    this.zscore_threshold = config.zscore_threshold ?? 2.0;
    this.iqr_multiplier = config.iqr_multiplier ?? 1.5;
    this.min_samples = config.min_samples ?? 5;
    this.thresholds = config.thresholds ?? {};
  }

  detect(memories: AnomalyMemory[], methods?: string[]): AnomalyAlert[] {
    const ms = methods ?? ["statistical", "frequency", "threshold"];
    const alerts: AnomalyAlert[] = [];
    if (memories.length < this.min_samples) return alerts;

    const values = this._extract_values(memories);
    if (values.length === 0) return alerts;

    if (ms.includes("statistical")) alerts.push(...this._detect_statistical(memories, values));
    if (ms.includes("frequency")) alerts.push(...this._detect_frequency(memories));
    if (ms.includes("threshold")) alerts.push(...this._detect_threshold(memories, values));

    this._total_processed += memories.length;
    this._total_anomalies += alerts.length;
    this._alerts.push(...alerts);
    return alerts;
  }

  private _extract_values(memories: AnomalyMemory[]): number[] {
    const values: number[] = [];
    for (const memory of memories) {
      let found = false;
      for (const key of ["value", "score", "count", "amount", "metric"]) {
        const v = memory[key];
        if (typeof v === "number") {
          values.push(v);
          found = true;
          break;
        }
      }
      if (!found) {
        const content = memory.content ?? "";
        values.push(typeof content === "string" ? content.length : 0);
      }
    }
    return values;
  }

  private _detect_statistical(memories: AnomalyMemory[], values: number[]): AnomalyAlert[] {
    const alerts: AnomalyAlert[] = [];
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
    const stdDev = variance > 0 ? Math.sqrt(variance) : 1.0;

    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    const q1 = sorted[Math.floor(n / 4)];
    const q3 = sorted[Math.floor((3 * n) / 4)];
    const iqr = q3 - q1;

    values.forEach((value, i) => {
      const zScore = stdDev > 0 ? Math.abs(value - mean) / stdDev : 0;
      const lowerBound = q1 - this.iqr_multiplier * iqr;
      const upperBound = q3 + this.iqr_multiplier * iqr;
      const isIqrAnomaly = value < lowerBound || value > upperBound;

      if (zScore > this.zscore_threshold || isIqrAnomaly) {
        const score = Math.min(1.0, zScore / (this.zscore_threshold * 2));
        const severity =
          score >= 0.9
            ? AnomalySeverity.CRITICAL
            : score >= 0.8
              ? AnomalySeverity.HIGH
              : score >= 0.7
                ? AnomalySeverity.MEDIUM
                : AnomalySeverity.LOW;

        const anomalyScore = new AnomalyScore(
          score,
          AnomalyCategory.STATISTICAL,
          severity,
          `Z-score: ${zScore.toFixed(2)}, IQR anomaly: ${isIqrAnomaly}`,
          { value, mean, std_dev: stdDev, z_score: zScore, iqr },
        );

        alerts.push(
          new AnomalyAlert(
            `alert_${alerts.length}`,
            memories[i].id ?? `unknown_${i}`,
            anomalyScore,
            new Date(),
            { method: "statistical" },
          ),
        );
      }
    });
    return alerts;
  }

  private _detect_frequency(memories: AnomalyMemory[]): AnomalyAlert[] {
    const alerts: AnomalyAlert[] = [];
    const behaviorCounts = new Map<string, number>();
    for (const memory of memories) {
      const behavior = memory.behavior ?? "unknown";
      behaviorCounts.set(behavior, (behaviorCounts.get(behavior) ?? 0) + 1);
    }

    const avgCount =
      behaviorCounts.size > 0
        ? [...behaviorCounts.values()].reduce((a, b) => a + b, 0) / behaviorCounts.size
        : 0;

    for (const [behavior, count] of behaviorCounts.entries()) {
      const deviation = Math.abs(count - avgCount) / Math.max(avgCount, 1);
      if (deviation > 1.5) {
        const score = Math.min(1.0, deviation / 2.0);
        const severity =
          score >= 0.8 ? AnomalySeverity.HIGH : score >= 0.7 ? AnomalySeverity.MEDIUM : AnomalySeverity.LOW;
        const anomalyScore = new AnomalyScore(
          score,
          AnomalyCategory.FREQUENCY,
          severity,
          `Behavior '${behavior}' has unusual frequency: ${count} vs avg ${avgCount.toFixed(1)}`,
          { behavior, count, avg_count: avgCount, deviation },
        );
        alerts.push(
          new AnomalyAlert(`alert_freq_${alerts.length}`, behavior, anomalyScore, new Date(), {
            method: "frequency",
            behavior,
          }),
        );
      }
    }
    return alerts;
  }

  private _detect_threshold(memories: AnomalyMemory[], values: number[]): AnomalyAlert[] {
    const alerts: AnomalyAlert[] = [];
    if (Object.keys(this.thresholds).length === 0) return alerts;

    values.forEach((value, i) => {
      for (const [name, cfg] of Object.entries(this.thresholds)) {
        let isAnomaly = false;
        let explanation = "";
        if (cfg.min !== undefined && value < cfg.min) {
          isAnomaly = true;
          explanation = `Value ${value} below minimum ${cfg.min}`;
        }
        if (cfg.max !== undefined && value > cfg.max) {
          isAnomaly = true;
          explanation = `Value ${value} above maximum ${cfg.max}`;
        }
        if (isAnomaly) {
          const anomalyScore = new AnomalyScore(
            0.8,
            AnomalyCategory.STATISTICAL,
            AnomalySeverity.HIGH,
            explanation,
            { threshold_name: name, value, min: cfg.min, max: cfg.max },
          );
          alerts.push(
            new AnomalyAlert(
              `alert_thresh_${alerts.length}`,
              memories[i].id ?? `unknown_${i}`,
              anomalyScore,
              new Date(),
              { method: "threshold", threshold_name: name },
            ),
          );
        }
      }
    });
    return alerts;
  }

  get_alerts(unresolved_only = true): AnomalyAlert[] {
    return unresolved_only ? this._alerts.filter((a) => !a.resolved) : this._alerts;
  }

  resolve_alert(alert_id: string): boolean {
    for (const alert of this._alerts) {
      if (alert.alert_id === alert_id) {
        alert.resolve();
        return true;
      }
    }
    return false;
  }

  get_statistics(): Record<string, number> {
    return {
      total_processed: this._total_processed,
      total_anomalies: this._total_anomalies,
      anomaly_rate: this._total_anomalies / Math.max(this._total_processed, 1),
      active_alerts: this.get_alerts(true).length,
    };
  }
}
