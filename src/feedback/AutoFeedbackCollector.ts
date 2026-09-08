/** claw-rl v6.2.0 — Auto feedback collector (orchestrator) */
import { SignalDeriver } from "../reward/SignalDeriver.js";
import { Deduplicator } from "./Deduplicator.js";
import { AutoFeedbackConfigLoader } from "./config.js";
import type { AutoFeedbackConfig, FeedbackEntry, TaskOutcome } from "./types.js";

export interface CollectResult {
  entry?: FeedbackEntry;
  collected: boolean;
  reason: "collected" | "disabled" | "duplicate";
}

/**
 * Orchestrates the feedback pipeline:
 *
 *   TaskCompletionHook ──> AutoFeedbackCollector
 *                              ├─ SignalDeriver (reward + signals)
 *                              └─ Deduplicator  (no double-count within window)
 *
 * Unified entry point: `collect(taskResult) -> FeedbackEntry`.
 */
export class AutoFeedbackCollector {
  private deriver: SignalDeriver;
  private dedup: Deduplicator;
  private enabled: boolean;
  private entries: FeedbackEntry[] = [];

  constructor(rawConfig?: unknown) {
    const cfg = new AutoFeedbackConfigLoader().load(rawConfig);
    this.enabled = cfg.auto_feedback;
    // v6.6.0（T1/T3）：precision 权重与 verify shaping 权重走配置链（缺省回落 loader 默认值）
    this.deriver = new SignalDeriver({
      ...cfg.feedback.rewardMapping,
      precisionContractWeight: cfg.feedback.precisionContractWeight,
      verifyShapingWeight: cfg.feedback.verifyShapingWeight,
    });
    this.dedup = new Deduplicator(cfg.feedback.dedupWindowMs);
  }

  /** Toggle the collector on/off at runtime (hot switch). */
  enable(on: boolean): void { this.enabled = on; }
  isEnabled(): boolean { return this.enabled; }

  get deriverInstance(): SignalDeriver { return this.deriver; }
  get deduplicator(): Deduplicator { return this.dedup; }

  /** Collect feedback for a completed task. Returns a FeedbackEntry when captured. */
  collect(taskResult: TaskOutcome): FeedbackEntry | undefined {
    return this.collectDetailed(taskResult).entry;
  }

  /** Collect with a structured reason (collected / disabled / duplicate). */
  collectDetailed(taskResult: TaskOutcome): CollectResult {
    if (!taskResult || typeof taskResult.taskId !== "string" || !taskResult.taskId) {
      return { collected: false, reason: "disabled" as const };
    }
    if (!this.enabled) return { collected: false, reason: "disabled" };
    if (!this.dedup.isNew(taskResult.taskId)) return { collected: false, reason: "duplicate" };

    const reward = this.deriver.derive(taskResult);
    const entry: FeedbackEntry = {
      taskId: taskResult.taskId,
      timestamp: Date.now(),
      reward,
      signals: this.deriver.signals(taskResult),
      rawOutcome: { ...taskResult },
    };
    this.entries.push(entry);
    return { entry, collected: true, reason: "collected" };
  }

  /** Batch collect many task results, deduplicating across the batch. */
  collectBatch(results: TaskOutcome[]): FeedbackEntry[] {
    const out: FeedbackEntry[] = [];
    for (const r of results) {
      const e = this.collect(r);
      if (e) out.push(e);
    }
    return out;
  }

  /** All captured feedback entries (in order). */
  all(): FeedbackEntry[] { return [...this.entries]; }
  count(): number { return this.entries.length; }
  clear(): void {
    this.entries = [];
    this.dedup.clear();
  }
}
