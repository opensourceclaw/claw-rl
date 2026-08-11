/** claw-rl v6.2.0 — Task completion hook (auto-capture on lifecycle completion) */
import type { AutoFeedbackConfig } from "../feedback/types.js";
import { AutoFeedbackCollector } from "../feedback/AutoFeedbackCollector.js";
import type { FeedbackEntry, TaskOutcome } from "../feedback/types.js";

export type CompletionListener = (entry: FeedbackEntry) => void;

/**
 * Hooks into task lifecycle completion events and triggers automatic feedback
 * capture via the AutoFeedbackCollector. Can be enabled/disabled at runtime.
 *
 *   hook.onComplete((entry) => ...)
 *   hook.complete(taskOutcome)   // invoked by the task lifecycle
 */
export class TaskCompletionHook {
  private collector: AutoFeedbackCollector;
  private listeners: CompletionListener[] = [];

  constructor(rawConfig?: unknown) {
    this.collector = new AutoFeedbackCollector(rawConfig);
  }

  get collectorInstance(): AutoFeedbackCollector { return this.collector; }
  enabled(): boolean { return this.collector.isEnabled(); }

  enable(on: boolean): void { this.collector.enable(on); }

  /** Register a listener invoked whenever feedback is auto-captured. */
  onComplete(listener: CompletionListener): void {
    this.listeners.push(listener);
  }

  /**
   * Invoked by the task lifecycle when a task completes.
   * Auto-captures feedback and notifies listeners; returns the entry when
   * captured (undefined when disabled or deduplicated).
   */
  complete(taskOutcome: TaskOutcome): FeedbackEntry | undefined {
    const result = this.collector.collectDetailed(taskOutcome);
    const entry = result.entry;
    if (entry) {
      for (const fn of this.listeners) {
        try { fn(entry); } catch { /* listener errors do not block capture */ }
      }
    }
    return entry;
  }

  getFeedback(): FeedbackEntry[] { return this.collector.all(); }
  count(): number { return this.collector.count(); }
}

/** Build a TaskCompletionHook from an AutoFeedbackConfig object. */
export function createTaskCompletionHook(config?: AutoFeedbackConfig): TaskCompletionHook {
  return new TaskCompletionHook(config);
}
