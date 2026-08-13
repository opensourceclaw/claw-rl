// Copyright 2026 Peter Cheng
// Temporal Pattern Recognition — Identify patterns in time-series data.
// Ported from legacy Python (src/claw_rl/pattern/temporal.py, v5.9.0).

export enum TemporalPatternType {
  PERIODIC = "periodic",
  SEQUENTIAL = "sequential",
  TRENDING = "trending",
  BURST = "burst",
  SEASONAL = "seasonal",
}

export interface TimeWindowDict {
  start: string;
  end: string;
  duration_seconds: number;
}

export class TimeWindow {
  constructor(public start: Date, public end: Date) {}

  duration(): number {
    return (this.end.getTime() - this.start.getTime()) / 1000;
  }

  contains(timestamp: Date): boolean {
    return this.start <= timestamp && timestamp <= this.end;
  }

  to_dict(): TimeWindowDict {
    return {
      start: this.start.toISOString(),
      end: this.end.toISOString(),
      duration_seconds: this.duration(),
    };
  }
}

export interface TemporalPatternDict {
  pattern_id: string;
  pattern_type: string;
  time_window: TimeWindowDict;
  confidence: number;
  frequency: number;
  period: number | null;
  sequence: string[] | null;
  trend_direction: string | null;
  metadata: Record<string, unknown>;
}

export class TemporalPattern {
  constructor(
    public pattern_id: string,
    public pattern_type: TemporalPatternType,
    public time_window: TimeWindow,
    public confidence: number,
    public frequency: number,
    public period: number | null = null,
    public sequence: string[] | null = null,
    public trend_direction: string | null = null,
    public metadata: Record<string, unknown> = {},
  ) {}

  to_dict(): TemporalPatternDict {
    return {
      pattern_id: this.pattern_id,
      pattern_type: this.pattern_type,
      time_window: this.time_window.to_dict(),
      confidence: this.confidence,
      frequency: this.frequency,
      period: this.period,
      sequence: this.sequence,
      trend_direction: this.trend_direction,
      metadata: this.metadata,
    };
  }

  is_significant(min_confidence = 0.7, min_frequency = 3): boolean {
    return this.confidence >= min_confidence && this.frequency >= min_frequency;
  }
}

export interface MemoryRecord {
  id?: string;
  timestamp?: Date;
  content?: string;
  [key: string]: unknown;
}

export interface TemporalRecognizerConfig {
  min_confidence?: number;
  min_frequency?: number;
  window_size_seconds?: number;
}

const PERIOD_SECONDS: Record<string, number> = {
  hourly: 3600,
  daily: 86400,
  weekly: 604800,
  monthly: 2592000,
};

export class TemporalPatternRecognizer {
  private min_confidence: number;
  private min_frequency: number;
  private window_size_seconds: number;
  private _total_processed = 0;
  private _patterns_found = 0;

  constructor(config: TemporalRecognizerConfig = {}) {
    this.min_confidence = config.min_confidence ?? 0.7;
    this.min_frequency = config.min_frequency ?? 3;
    this.window_size_seconds = config.window_size_seconds ?? 3600;
  }

  recognize(
    memories: MemoryRecord[],
    pattern_types?: TemporalPatternType[],
  ): TemporalPattern[] {
    const types =
      pattern_types ??
      [
        TemporalPatternType.PERIODIC,
        TemporalPatternType.SEQUENTIAL,
        TemporalPatternType.TRENDING,
        TemporalPatternType.BURST,
      ];

    const patterns: TemporalPattern[] = [];
    const sorted = this._sort_by_timestamp(memories);

    for (const type of types) {
      if (type === TemporalPatternType.PERIODIC) {
        patterns.push(...this._recognize_periodic(sorted));
      } else if (type === TemporalPatternType.SEQUENTIAL) {
        patterns.push(...this._recognize_sequential(sorted));
      } else if (type === TemporalPatternType.TRENDING) {
        patterns.push(...this._recognize_trending(sorted));
      } else if (type === TemporalPatternType.BURST) {
        patterns.push(...this._recognize_burst(sorted));
      }
    }

    this._total_processed += memories.length;
    this._patterns_found += patterns.length;
    return patterns;
  }

  private _sort_by_timestamp(memories: MemoryRecord[]): MemoryRecord[] {
    return [...memories].sort((a, b) => {
      const ta = a.timestamp?.getTime() ?? 0;
      const tb = b.timestamp?.getTime() ?? 0;
      return ta - tb;
    });
  }

  private _recognize_periodic(memories: MemoryRecord[]): TemporalPattern[] {
    const patterns: TemporalPattern[] = [];
    if (memories.length < this.min_frequency) return patterns;

    const intervals = new Map<string, MemoryRecord[]>();

    for (const memory of memories) {
      const ts = memory.timestamp ?? new Date();
      for (const [periodName, periodDelta] of Object.entries(PERIOD_SECONDS)) {
        const key = this._intervalKey(ts, periodName);
        const mapKey = `${periodName}::${key}`;
        const group = intervals.get(mapKey) ?? [];
        group.push(memory);
        intervals.set(mapKey, group);
      }
    }

    let idx = 0;
    for (const [mapKey, group] of intervals.entries()) {
      if (group.length < this.min_frequency) continue;
      const periodName = mapKey.split("::")[0];
      const periodDelta = PERIOD_SECONDS[periodName];
      const confidence = Math.min(1.0, group.length / 10.0);

      patterns.push(
        new TemporalPattern(
          `periodic_${periodName}_${idx++}`,
          TemporalPatternType.PERIODIC,
          new TimeWindow(
            group[0].timestamp ?? new Date(),
            group[group.length - 1].timestamp ?? new Date(),
          ),
          confidence,
          group.length,
          periodDelta,
          null,
          null,
          { period_type: periodName, interval_key: mapKey },
        ),
      );
    }
    return patterns;
  }

  private _intervalKey(ts: Date, periodName: string): string {
    const y = ts.getUTCFullYear();
    const m = String(ts.getUTCMonth() + 1).padStart(2, "0");
    const d = String(ts.getUTCDate()).padStart(2, "0");
    if (periodName === "hourly") {
      const h = String(ts.getUTCHours()).padStart(2, "0");
      return `${y}-${m}-${d} ${h}:00`;
    }
    if (periodName === "daily") return `${y}-${m}-${d}`;
    if (periodName === "weekly") {
      const week = Math.floor(ts.getTime() / (7 * 86400 * 1000));
      return `${y}-${week}`;
    }
    return `${y}-${m}`;
  }

  private _recognize_sequential(memories: MemoryRecord[]): TemporalPattern[] {
    const patterns: TemporalPattern[] = [];
    if (memories.length < 3) return patterns;

    const sequences = new Map<string, number>();
    for (let i = 0; i < memories.length - 2; i++) {
      const seq = [
        (memories[i].content ?? "").slice(0, 50),
        (memories[i + 1].content ?? "").slice(0, 50),
        (memories[i + 2].content ?? "").slice(0, 50),
      ];
      const key = seq.join("\u0000");
      sequences.set(key, (sequences.get(key) ?? 0) + 1);
    }

    let idx = 0;
    for (const [key, count] of sequences.entries()) {
      if (count < this.min_frequency) continue;
      const confidence = Math.min(1.0, count / 5.0);
      patterns.push(
        new TemporalPattern(
          `sequential_${idx++}`,
          TemporalPatternType.SEQUENTIAL,
          new TimeWindow(
            memories[0].timestamp ?? new Date(),
            memories[memories.length - 1].timestamp ?? new Date(),
          ),
          confidence,
          count,
          null,
          key.split("\u0000"),
          null,
          { sequence_length: 3 },
        ),
      );
    }
    return patterns;
  }

  private _recognize_trending(memories: MemoryRecord[]): TemporalPattern[] {
    const patterns: TemporalPattern[] = [];
    if (memories.length < 5) return patterns;

    const windowSize = this.window_size_seconds;
    const windows = new Map<number, MemoryRecord[]>();
    for (const memory of memories) {
      const ts = memory.timestamp ?? new Date();
      const key = Math.floor(ts.getTime() / 1000 / windowSize);
      const g = windows.get(key) ?? [];
      g.push(memory);
      windows.set(key, g);
    }

    const counts = [...windows.keys()].sort((a, b) => a - b).map((k) => windows.get(k)!.length);
    if (counts.length >= 3) {
      const mid = Math.floor(counts.length / 2);
      const first = counts.slice(0, mid);
      const second = counts.slice(mid);
      const firstAvg = first.reduce((a, b) => a + b, 0) / Math.max(mid, 1);
      const secondAvg = second.reduce((a, b) => a + b, 0) / Math.max(counts.length - mid, 1);

      let trendDirection: string;
      let confidence: number;
      if (secondAvg > firstAvg * 1.5) {
        trendDirection = "up";
        confidence = Math.min(1.0, (secondAvg - firstAvg) / firstAvg);
      } else if (secondAvg < firstAvg * 0.5) {
        trendDirection = "down";
        confidence = Math.min(1.0, (firstAvg - secondAvg) / firstAvg);
      } else {
        trendDirection = "stable";
        confidence = 0.5;
      }

      patterns.push(
        new TemporalPattern(
          `trending_${patterns.length}`,
          TemporalPatternType.TRENDING,
          new TimeWindow(
            memories[0].timestamp ?? new Date(),
            memories[memories.length - 1].timestamp ?? new Date(),
          ),
          confidence,
          memories.length,
          null,
          null,
          trendDirection,
          { first_half_avg: firstAvg, second_half_avg: secondAvg },
        ),
      );
    }
    return patterns;
  }

  private _recognize_burst(memories: MemoryRecord[]): TemporalPattern[] {
    const patterns: TemporalPattern[] = [];
    if (memories.length < 5) return patterns;

    const windowSize = this.window_size_seconds;
    const windows = new Map<number, MemoryRecord[]>();
    for (const memory of memories) {
      const ts = memory.timestamp ?? new Date();
      const key = Math.floor(ts.getTime() / 1000 / windowSize);
      const g = windows.get(key) ?? [];
      g.push(memory);
      windows.set(key, g);
    }

    const sortedKeys = [...windows.keys()].sort((a, b) => a - b);
    const counts = sortedKeys.map((k) => windows.get(k)!.length);
    if (counts.length < 3) return patterns;

    const avgCount = counts.reduce((a, b) => a + b, 0) / counts.length;
    const burstThreshold = avgCount * 2;

    sortedKeys.forEach((key, i) => {
      const count = counts[i];
      if (count > burstThreshold) {
        const severity = (count - avgCount) / avgCount;
        const confidence = Math.min(1.0, severity);
        const start = new Date(key * windowSize * 1000);
        const end = new Date(start.getTime() + windowSize * 1000);
        patterns.push(
          new TemporalPattern(
            `burst_${patterns.length}`,
            TemporalPatternType.BURST,
            new TimeWindow(start, end),
            confidence,
            count,
            null,
            null,
            null,
            { avg_count: avgCount, burst_threshold: burstThreshold, severity },
          ),
        );
      }
    });
    return patterns;
  }

  get_statistics(): Record<string, number> {
    return { total_processed: this._total_processed, patterns_found: this._patterns_found };
  }
}
