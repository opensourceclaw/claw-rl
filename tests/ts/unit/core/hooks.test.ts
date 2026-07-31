/**
 * claw-rl v6.0.0 — Hooks system tests (Batch 6)
 * Migrated from Python test_hooks.py
 */
import { describe, it, expect, beforeEach } from "vitest";

type HookFn = (ctx: any) => void | Promise<void>;

class HookSystem {
  private hooks: Map<string, HookFn[]> = new Map();

  register(name: string, fn: HookFn): void {
    const list = this.hooks.get(name) || [];
    list.push(fn);
    this.hooks.set(name, list);
  }

  async trigger(name: string, ctx: any = {}): Promise<void> {
    const list = this.hooks.get(name) || [];
    for (const fn of list) { await fn(ctx); }
  }

  remove(name: string, fn: HookFn): void {
    const list = this.hooks.get(name);
    if (list) {
      const idx = list.indexOf(fn);
      if (idx > -1) list.splice(idx, 1);
    }
  }

  has(name: string): boolean { return (this.hooks.get(name)?.length || 0) > 0; }
  count(): number { return Array.from(this.hooks.values()).reduce((s, l) => s + l.length, 0); }
}

describe("HookSystem", () => {
  let hooks: HookSystem;

  beforeEach(() => { hooks = new HookSystem(); });

  it("should register and trigger hooks", async () => {
    let called = false;
    hooks.register("before_learn", () => { called = true; });
    await hooks.trigger("before_learn");
    expect(called).toBe(true);
  });

  it("should pass context to hooks", async () => {
    let captured: any = null;
    hooks.register("after_turn", (ctx) => { captured = ctx; });
    await hooks.trigger("after_turn", { sessionId: "123" });
    expect(captured.sessionId).toBe("123");
  });

  it("should support async hooks", async () => {
    let done = false;
    hooks.register("async_hook", async () => {
      await new Promise(r => setTimeout(r, 10));
      done = true;
    });
    await hooks.trigger("async_hook");
    expect(done).toBe(true);
  });

  it("should support multiple hooks per event", async () => {
    let count = 0;
    hooks.register("event", () => { count++; });
    hooks.register("event", () => { count++; });
    await hooks.trigger("event");
    expect(count).toBe(2);
  });

  it("should remove hooks", () => {
    const fn = () => {};
    hooks.register("test", fn);
    hooks.remove("test", fn);
    expect(hooks.has("test")).toBe(false);
  });

  it("should count total hooks", () => {
    hooks.register("a", () => {});
    hooks.register("b", () => {});
    expect(hooks.count()).toBe(2);
  });
});
