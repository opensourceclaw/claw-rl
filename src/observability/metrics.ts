/** claw-rl Observability — TS migration */
export interface MetricSnapshot {
  name: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

export class MetricsCollector {
  private metrics: MetricSnapshot[] = [];
  private maxSize: number;

  constructor(maxSize = 1000) { this.maxSize = maxSize; }

  /** Record a metric */
  record(name: string, value: number, labels: Record<string, string> = {}): MetricSnapshot {
    const snap: MetricSnapshot = {
      name, value: Math.round(value * 1000) / 1000,
      timestamp: new Date().toISOString(),
      labels,
    };
    this.metrics.push(snap);
    if (this.metrics.length > this.maxSize) this.metrics = this.metrics.slice(-this.maxSize);
    return snap;
  }

  /** Get recent values for a metric */
  query(name: string, limit = 50): MetricSnapshot[] {
    return this.metrics.filter((m) => m.name === name).slice(-limit);
  }

  /** Get average of a metric */
  average(name: string, window = 50): number {
    const recent = this.query(name, window);
    if (recent.length === 0) return 0;
    return Math.round(
      (recent.reduce((s, m) => s + m.value, 0) / recent.length) * 1000
    ) / 1000;
  }

  get metricCount(): number { return this.metrics.length; }
  reset(): void { this.metrics = []; }
}
