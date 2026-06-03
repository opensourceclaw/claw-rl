/** claw-rl Hooks — Lifecycle interception (TS migration) */
export type HookEvent = "pre_action" | "post_action" | "pre_learn" | "post_learn";

export interface HookContext {
  event: HookEvent;
  action?: string;
  reward?: number;
  metadata: Record<string, unknown>;
  timestamp: string;
}

export type HookFn = (ctx: HookContext) => HookContext;

export class HookManager {
  private hooks = new Map<HookEvent, HookFn[]>();

  /** Register a hook for an event */
  on(event: HookEvent, fn: HookFn): void {
    const list = this.hooks.get(event) ?? [];
    list.push(fn);
    this.hooks.set(event, list);
  }

  /** Run all hooks for an event (pipeline) */
  run(event: HookEvent, ctx: Partial<HookContext> = {}): HookContext {
    const context: HookContext = {
      event,
      metadata: ctx.metadata ?? {},
      timestamp: new Date().toISOString(),
      action: ctx.action,
      reward: ctx.reward,
    };

    const fns = this.hooks.get(event) ?? [];
    let current = context;

    for (const fn of fns) {
      try {
        current = fn(current);
      } catch { /* hook errors don't block pipeline */ }
    }

    return current;
  }

  /** Remove all hooks for an event */
  clear(event?: HookEvent): void {
    if (event) this.hooks.delete(event);
    else this.hooks.clear();
  }

  get hookCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const [k, v] of this.hooks) counts[k] = v.length;
    return counts;
  }
}
