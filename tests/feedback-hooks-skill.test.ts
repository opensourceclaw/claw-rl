/**
 * claw-rl — feedback/hooks/skill module coverage (v2-COVERAGE)
 */
import { describe, it, expect, vi } from "vitest";
import { FeedbackCollectorV2 } from "../src/feedback/collector.js";
import { FeedbackAggregator } from "../src/feedback/aggregator.js";
import { BinaryRLJudge } from "../src/feedback/binary_rl.js";
import { FeedbackExtractor } from "../src/feedback/extractor.js";
import { FeedbackHistory } from "../src/feedback/history.js";
import { ImplicitFeedback } from "../src/feedback/implicit.js";
import { OPDHintExtractor } from "../src/feedback/opd_hint.js";
import { PriorityQueue } from "../src/feedback/queue.js";
import { SignalFusion } from "../src/feedback/signal_fusion.js";
import { FeedbackStorage } from "../src/feedback/storage.js";
import { AutoFeedbackConfigLoader } from "../src/feedback/config.js";
import { Deduplicator } from "../src/feedback/Deduplicator.js";
import { AutoFeedbackCollector } from "../src/feedback/AutoFeedbackCollector.js";
import { HookManager } from "../src/hooks/index.js";
import { PreSessionHook, PostSessionHook } from "../src/hooks/pre_session.js";
import { TaskCompletionHook, createTaskCompletionHook } from "../src/hooks/TaskCompletionHook.js";
import { collectFeedback } from "../src/skill/collectFeedback.js";
import { getRules, formatRules } from "../src/skill/getRules.js";
import { updateStatus, getStatus, formatStatus } from "../src/skill/status.js";

describe("feedback basics", () => {
  it("FeedbackCollectorV2 adds and counts", () => {
    const c = new FeedbackCollectorV2();
    c.add("great work", "explicit");
    c.add("improve this");
    expect(c.count()).toBe(2);
  });

  it("FeedbackAggregator records and reports rates", () => {
    const a = new FeedbackAggregator();
    a.record("positive");
    a.record("positive");
    a.record("negative");
    const s = a.stats();
    expect(s.positive).toBe(2);
    expect(s.negative).toBe(1);
    expect(s.positiveRate).toBeCloseTo(0.67);
  });

  it("BinaryRLJudge scores positive/negative/neutral", () => {
    const j = new BinaryRLJudge();
    expect(j.judge("this is great and works nicely")).toEqual({ reward: 1, confidence: 0.8 });
    expect(j.judge("this is broken, failed badly")).toEqual({ reward: -1, confidence: 0.8 });
    expect(j.judge("ok whatever")).toEqual({ reward: 0, confidence: 0.5 });
    // mixed: one positive + one negative -> tie -> neutral
    expect(j.judge("good but wrong")).toEqual({ reward: 0, confidence: 0.5 });
  });

  it("FeedbackExtractor extracts sentiment and keywords", () => {
    const e = new FeedbackExtractor();
    expect(e.extract("this is good work").sentiment).toBe("positive");
    expect(e.extract("this is bad output").sentiment).toBe("negative");
    expect(e.extract("neutral sentence here").sentiment).toBe("neutral");
    expect(e.extract("this is good work").keywords).toContain("work");
  });

  it("FeedbackHistory adds, trims to 500 and averages", () => {
    const h = new FeedbackHistory();
    expect(h.avgReward()).toBe(0);
    h.add("a", 1);
    h.add("b", -1);
    expect(h.recent()).toHaveLength(2);
    expect(h.avgReward()).toBe(0);
    for (let i = 0; i < 600; i++) h.add("x", 0);
    expect(h.recent(1000)).toHaveLength(500);
  });

  it("ImplicitFeedback detects satisfaction", () => {
    const d = new ImplicitFeedback();
    expect(d.detect("thanks a lot!")).toEqual({ satisfaction: "high" });
    expect(d.detect("this is wrong")).toEqual({ satisfaction: "low" });
    expect(d.detect("hmm")).toEqual({ satisfaction: "neutral" });
  });

  it("OPDHintExtractor extracts should/instead/try hints", () => {
    const o = new OPDHintExtractor();
    const hints = o.extract("you should retry with a timeout instead of failing");
    expect(hints.length).toBeGreaterThanOrEqual(2);
    expect(o.extract("try running tests first")[0]).toContain("running");
    const fallback = o.extract("plain sentence");
    expect(fallback).toHaveLength(1);
    expect(fallback[0]).toBe("plain sentence");
    const long = o.extract("x".repeat(150));
    expect(long[0].length).toBe(100);
  });

  it("PriorityQueue dequeues by priority", () => {
    const q = new PriorityQueue();
    q.enqueue("low", 1);
    q.enqueue("high", 9);
    q.enqueue("mid", 5);
    expect(q.size).toBe(3);
    expect(q.dequeue()?.feedback).toBe("high");
    expect(q.dequeue()?.feedback).toBe("mid");
    expect(q.dequeue()?.feedback).toBe("low");
    expect(q.dequeue()).toBeNull();
  });

  it("SignalFusion averages values and returns 0 for empty", () => {
    expect(new SignalFusion().fuse([])).toBe(0);
    expect(new SignalFusion().fuse([{ source: "a", value: 1 }, { source: "b", value: 3 }])).toBe(2);
  });

  it("FeedbackStorage saves and loads per session", () => {
    const s = new FeedbackStorage();
    expect(s.load("s1")).toEqual([]);
    s.save("s1", "good", 1);
    s.save("s1", "bad", -1);
    expect(s.load("s1")).toHaveLength(2);
    expect(s.load("s2")).toEqual([]);
  });
});

describe("AutoFeedbackConfigLoader", () => {
  it("loads defaults for empty/partial input", () => {
    const loader = new AutoFeedbackConfigLoader();
    const cfg = loader.load(null);
    expect(cfg.auto_feedback).toBe(true);
    expect(cfg.feedback.dedupWindowMs).toBeGreaterThan(0);
    expect(cfg.feedback.rewardMapping.success).toBeGreaterThan(0);
    const partial = loader.load({ auto_feedback: false });
    expect(partial.auto_feedback).toBe(false);
    const typed = loader.load({ feedback: { rewardMapping: { success: 1.5, efficiencyMaxBonus: 5 } } });
    expect(typed.feedback.rewardMapping.success).toBe(1.5);
    expect(typed.feedback.rewardMapping.efficiencyMaxBonus).toBe(1); // bounded to 0..1
    const nonObj = loader.load("string" as never);
    expect(nonObj.auto_feedback).toBe(true);
  });

  it("normalizeRewardMapping replaces invalid values", () => {
    const loader = new AutoFeedbackConfigLoader();
    const out = loader.normalizeRewardMapping({ success: NaN, failure: -2, timeout: 0, efficiencyMaxBonus: 2 } as never);
    expect(out.success).toBeGreaterThan(0);
    expect(out.failure).toBeLessThanOrEqual(0);
    expect(out.efficiencyMaxBonus).toBe(1);
  });
});

describe("Deduplicator", () => {
  it("dedupes within window and re-allows after expiry", () => {
    const d = new Deduplicator(1000);
    expect(d.windowMsValue).toBe(1000);
    expect(d.isNew("t1", 1000)).toBe(true);
    expect(d.isNew("t1", 1500)).toBe(false);
    expect(d.isNew("t1", 3000)).toBe(true); // 2000ms later, past window
    expect(d.size).toBe(1);
  });

  it("prunes stale entries and supports clear", () => {
    const d = new Deduplicator(100);
    d.isNew("a", 1000, false);
    d.isNew("b", 1000, false);
    expect(d.size).toBe(2);
    expect(d.prune(1500)).toBe(2); // both past window
    d.isNew("c", 2000);
    d.clear();
    expect(d.size).toBe(0);
    expect(new Deduplicator(0).windowMsValue).toBeGreaterThan(0); // invalid -> default
  });
});

describe("AutoFeedbackCollector", () => {
  const outcome = { taskId: "t1", success: true, durationMs: 1000 };

  it("collects success and failure with derived rewards", () => {
    const c = new AutoFeedbackCollector();
    const entry = c.collect(outcome);
    expect(entry).toBeDefined();
    expect(entry!.taskId).toBe("t1");
    expect(entry!.reward).toBeGreaterThan(0);
    expect(entry!.signals.efficiency).toBeGreaterThanOrEqual(0);
    expect(c.count()).toBe(1);
    const failed = c.collect({ taskId: "t2", success: false, durationMs: 100 });
    expect(failed!.reward).toBeLessThan(0);
    expect(failed!.signals.success).toBe(false);
    const timeout = c.collect({ taskId: "t3", success: false, durationMs: 5000, timedOut: true });
    expect(timeout!.reward).toBeLessThanOrEqual(0);
  });

  it("reports disabled/duplicate reasons and invalid input", () => {
    const c = new AutoFeedbackCollector();
    const dup = c.collectDetailed(outcome);
    expect(dup.reason).toBe("collected");
    expect(c.collectDetailed(outcome).reason).toBe("duplicate");
    expect(c.collectDetailed({} as never).reason).toBe("disabled"); // invalid taskId
    c.enable(false);
    expect(c.collectDetailed({ taskId: "t9", success: true, durationMs: 1 }).reason).toBe("disabled");
    expect(c.isEnabled()).toBe(false);
  });

  it("batches and clears", () => {
    const c = new AutoFeedbackCollector();
    const out = c.collectBatch([
      { taskId: "a", success: true, durationMs: 100 },
      { taskId: "a", success: true, durationMs: 100 }, // duplicate in batch
      { taskId: "b", success: false, durationMs: 100 },
    ]);
    expect(out).toHaveLength(2);
    expect(c.all()).toHaveLength(2);
    c.clear();
    expect(c.count()).toBe(0);
    // same task again is now new after clear
    expect(c.collect({ taskId: "a", success: true, durationMs: 100 })).toBeDefined();
  });
});

describe("hooks", () => {
  it("HookManager runs pipelines, catches errors and counts", () => {
    const hm = new HookManager();
    expect(hm.hookCounts).toEqual({});
    hm.on("pre_action", (ctx) => ({ ...ctx, metadata: { ...ctx.metadata, x: 1 } }));
    hm.on("pre_action", () => { throw new Error("boom"); });
    hm.on("pre_action", (ctx) => ({ ...ctx, metadata: { ...ctx.metadata, x: 2 } }));
    const out = hm.run("pre_action", { action: "act" });
    expect(out.event).toBe("pre_action");
    expect(out.metadata).toEqual({ x: 2 });
    expect(out.timestamp).toBeDefined();
    expect(hm.hookCounts.pre_action).toBe(3);
    hm.clear("pre_action");
    expect(hm.hookCounts.pre_action).toBeUndefined();
    hm.on("pre_learn", (ctx) => ctx);
    hm.clear();
    expect(hm.hookCounts).toEqual({});
    expect(hm.run("unknown" as never).metadata).toEqual({});
  });

  it("PreSessionHook/PostSessionHook bridge to manager", () => {
    const hm = new HookManager();
    hm.on("pre_action", (ctx) => ({ ...ctx, metadata: { ...ctx.metadata, injected: true } }));
    expect(new PreSessionHook(hm).run({ a: 1 })).toEqual({ a: 1, injected: true });
    expect(new PostSessionHook(hm).run({ b: 2 })).toEqual({ b: 2 }); // no post_action hooks
  });

  it("TaskCompletionHook captures on complete and notifies listeners", () => {
    const hook = new TaskCompletionHook();
    expect(hook.enabled()).toBe(true);
    const listener = vi.fn();
    hook.onComplete(listener);
    const entry = hook.complete({ taskId: "t1", success: true, durationMs: 100 });
    expect(entry).toBeDefined();
    expect(listener).toHaveBeenCalledWith(entry);
    expect(hook.count()).toBe(1);
    expect(hook.getFeedback()).toHaveLength(1);
    expect(hook.complete({ taskId: "t1", success: true, durationMs: 100 })).toBeUndefined(); // dedup
    hook.enable(false);
    expect(hook.enabled()).toBe(false);
    expect(hook.complete({ taskId: "t2", success: true, durationMs: 100 })).toBeUndefined();
    expect(hook.collectorInstance).toBeDefined();
  });

  it("createTaskCompletionHook builds with config", () => {
    const hook = createTaskCompletionHook({ auto_feedback: true, feedback: { dedupWindowMs: 5000, rewardMapping: { success: 1, failure: -1, timeout: 0, efficiencyMaxBonus: 0.5 } } });
    expect(hook).toBeInstanceOf(TaskCompletionHook);
    expect(hook.complete({ taskId: "x", success: true, durationMs: 1 })).toBeDefined();
  });
});

describe("skill functions", () => {
  it("collectFeedback queues positive and negative signals", async () => {
    const judge = { judge: vi.fn().mockReturnValue({ reward: 1, confidence: 0.8 }) };
    const extractor = { extract: vi.fn().mockReturnValue({ content: "do better" }) };
    const loop = { queueFeedback: vi.fn().mockResolvedValue(undefined) };
    const pos = await collectFeedback("great work", {}, judge as never, extractor as never, loop as never);
    expect(pos.signal).toBe("positive");
    expect(pos.confidence).toBe(0.8);
    expect(loop.queueFeedback).toHaveBeenCalledWith("great work", "positive", "general");
    const neg = await collectFeedback("should fix", { negative: true, action: "write" }, judge as never, extractor as never, loop as never);
    expect(neg.signal).toBe("negative");
    expect(neg.hint).toBe("do better");
    expect(loop.queueFeedback).toHaveBeenCalledWith("should fix", "negative", "write");
  });

  it("getRules maps and formats rules", async () => {
    const loop = { getRules: vi.fn().mockResolvedValue([{ priority: "high", content: "rule one", source: "user" }]) };
    const rules = await getRules(loop as never, { topK: 5, context: "ctx" });
    expect(rules).toHaveLength(1);
    expect(rules[0]).toEqual({ priority: "high", content: "rule one", source: "user" });
    expect(loop.getRules).toHaveBeenCalledWith(5, "ctx");
    expect(await getRules(loop as never)).toHaveLength(1); // default topK
    const empty = await getRules({ getRules: vi.fn().mockResolvedValue([]) } as never);
    expect(formatRules(empty)).toBe("No learned rules found");
    const missing = await getRules({ getRules: vi.fn().mockResolvedValue([{ content: "x" }]) } as never);
    expect(missing[0]).toEqual({ priority: "normal", content: "x", source: "unknown" });
    expect(formatRules(rules)).toContain("rule one");
    expect(formatRules(rules)).toContain("user");
  });

  it("updateStatus/getStatus/formatStatus track counters", () => {
    const before = getStatus();
    updateStatus(3, 2, 0.7);
    const s = getStatus();
    expect(s.totalFeedbacks).toBe(before.totalFeedbacks + 3);
    expect(s.totalRules).toBe(before.totalRules + 2);
    expect(s.recentRules).toBe(before.recentRules + 2);
    expect(s.confidence).toBe(0.7);
    expect(s.lastLearningAt).toBeDefined();
    updateStatus(1, 0, 0.9);
    expect(getStatus().confidence).toBeCloseTo(0.8); // averaged
    const text = formatStatus(s);
    expect(text).toContain("6.0.0");
    expect(text).toContain("70.0%");
    const noLast = formatStatus({ ...s, lastLearningAt: undefined });
    expect(noLast).not.toContain("Last Learning");
  });
});
