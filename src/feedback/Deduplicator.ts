/** claw-rl v6.2.0 — Feedback deduplicator (task_id + timestamp sliding window) */
import { DEFAULT_DEDUP_WINDOW_MS } from "./types.js";

export interface DedupKey {
  taskId: string;
  timestamp: number;
}

/**
 * Deduplicates feedback by `task_id` within a sliding window, so the same task
 * is not double-counted within recent history. Entries older than the window
 * are pruned and become dedup-able again.
 */
export class Deduplicator {
  private windowMs: number;
  private seen = new Map<string, number>();

  constructor(windowMs: number = DEFAULT_DEDUP_WINDOW_MS) {
    this.windowMs = windowMs > 0 ? windowMs : DEFAULT_DEDUP_WINDOW_MS;
  }

  get windowMsValue(): number { return this.windowMs; }

  private key(taskId: string): string { return `task:${taskId}`; }

  /** Prune entries that fell outside the sliding window. */
  prune(now: number = Date.now()): number {
    const cutoff = now - this.windowMs;
    let removed = 0;
    for (const [k, ts] of this.seen) {
      if (ts < cutoff) { this.seen.delete(k); removed++; }
    }
    return removed;
  }

  /**
   * Checks whether the task is new within the window (true == not yet seen).
   * Marks it as seen regardless of the result.
   */
  isNew(taskId: string, timestamp: number = Date.now(), pruneFirst: boolean = true): boolean {
    if (pruneFirst) this.prune(timestamp);
    const k = this.key(taskId);
    const existing = this.seen.get(k);
    const fresh = existing === undefined || existing <= timestamp - this.windowMs;
    this.seen.set(k, timestamp);
    return fresh;
  }

  /** Reset all tracked state. */
  clear(): void { this.seen.clear(); }

  /** Number of tasks currently tracked within the window. */
  get size(): number { return this.seen.size; }
}
