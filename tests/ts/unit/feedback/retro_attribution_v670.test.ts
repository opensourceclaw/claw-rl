/**
 * claw-rl v6.7.0 (T1-T3) — attributeMultiHop 测试（设计 §8 27 条映射表）
 *
 * 图 fixture 语义（探针实证 2026-09-13）：
 * - 跨 run depends-on 链（v0.13 命名空间形态）：traceRegressionPropagation 走
 *   outEdges（from=下游/后继 → to=上游/前驱），链序 = suspicionScore 降序 → depth → nodeId；
 *   mode "cluster-fallback" 是 trace 的正常模式（非降级信号——实现期勘误 D6）。
 * - locateFirstDivergence 只认非命名空间 id（graph regression.ts:432/384 冻结面），
 *   status-differ 场景 root = failed 侧节点（node-missing 时 root 为 null）。
 * R3：suspicionScore 只排序不进 reward——penalty 断言不含 suspicion 因子。
 */
import { describe, it, expect, vi } from "vitest";
import { InMemoryGraphStore } from "claw-graph";
import type { GraphStore } from "claw-graph";
import { RetroAttribution } from "../../../../src/feedback/retro_attribution.js";
import type { HostRunContext } from "../../../../src/feedback/retro_attribution.js";
import { RetroStore } from "../../../../src/feedback/retro_store.js";
import { PolicyUpdater, type Policy } from "../../../../src/learning-loop/policy-updater.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

const prov = { actor: "test", action: "add", time: "2026-09-13T00:00:00.000Z" };
const regressed = 2;

/** 跨 run 命名空间图：anchor t4 → 链 5 项（t3 d1 / t2 d2 / t1 d3 / pB 根 d4 / pA 根 d5，跨 run 边 d4→d5 段）。
 *  探针分数：0.7/0.7/0.5(t1 completed 无 suspect 加成)/0.7/0.7 → maxUpstream=3 取 t3,t2,pB。 */
function mkNamespaceGraph(): InMemoryGraphStore {
  const g = new InMemoryGraphStore();
  const tx = g.beginTx();
  const nodes: Array<[string, string | undefined]> = [
    ["run:old:pipeline:pA", undefined],
    ["run:new:pipeline:pB", undefined],
    ["run:new:pipeline:pB:t1", "completed"],
    ["run:new:pipeline:pB:t2", undefined],
    ["run:new:pipeline:pB:t3", undefined],
    ["run:new:pipeline:pB:t4", undefined],
  ];
  for (const [id, status] of nodes) {
    tx.addNode({ id, type: "task", attrs: status ? { name: id, status } : { name: id }, provenance: prov });
  }
  const e = (from: string, to: string) => tx.addEdge({ from, to, predicate: "depends-on", status: "active", provenance: prov });
  e("run:new:pipeline:pB:t4", "run:new:pipeline:pB:t3");
  e("run:new:pipeline:pB:t3", "run:new:pipeline:pB:t2");
  e("run:new:pipeline:pB:t2", "run:new:pipeline:pB:t1");
  e("run:new:pipeline:pB:t1", "run:new:pipeline:pB");
  e("run:new:pipeline:pB", "run:old:pipeline:pA"); // 跨 run 边：new depends-on old
  tx.commit();
  return g;
}

/** 旧式（非命名空间）双 run 图，status-differ @ implementation：root = pipeline:fB:implementation。 */
function mkLegacyDivergenceGraph(): InMemoryGraphStore {
  const g = new InMemoryGraphStore();
  const tx = g.beginTx();
  const nodes: Array<[string, string | undefined]> = [
    ["pipeline:fA", undefined], ["pipeline:fA:design-review", "completed"], ["pipeline:fA:implementation", "completed"], ["pipeline:fA:unit-test", "completed"],
    ["pipeline:fB", undefined], ["pipeline:fB:design-review", "completed"], ["pipeline:fB:implementation", "failed"], ["pipeline:fB:unit-test", undefined],
  ];
  for (const [id, status] of nodes) {
    tx.addNode({ id, type: "task", attrs: status ? { name: id, status } : { name: id }, provenance: prov });
  }
  const e = (from: string, to: string) => tx.addEdge({ from, to, predicate: "depends-on", status: "active", provenance: prov });
  e("pipeline:fB:unit-test", "pipeline:fB:implementation");
  e("pipeline:fB:implementation", "pipeline:fB:design-review");
  e("pipeline:fB:design-review", "pipeline:fB");
  e("pipeline:fB", "pipeline:fA");
  e("pipeline:fA:unit-test", "pipeline:fA:implementation");
  e("pipeline:fA:implementation", "pipeline:fA:design-review");
  e("pipeline:fA:design-review", "pipeline:fA");
  tx.commit();
  return g;
}

/** 单跳 depends-on 图（单跳退化等价用）。 */
function mkSingleHopGraph(): InMemoryGraphStore {
  const g = new InMemoryGraphStore();
  const tx = g.beginTx();
  for (const n of ["task-x", "decision-d1"]) tx.addNode({ id: n, type: "task", attrs: { name: n }, provenance: prov });
  tx.addEdge({ from: "task-x", to: "decision-d1", predicate: "depends-on", status: "active", provenance: prov });
  tx.commit();
  return g;
}

function outcome(overrides: Partial<TaskOutcome> = {}): TaskOutcome {
  return {
    taskId: "task-r",
    success: true,
    durationMs: 60000,
    metadata: { graphNodeId: "run:new:pipeline:pB:t4" },
    precisionFace: { testsImproved: 0, testsRegressed: regressed },
    ...overrides,
  };
}

const noopWarn = () => undefined;
function makeRetro(graph: GraphStore, extra: Record<string, unknown> = {}, warnSpy?: (m: string) => void): RetroAttribution {
  return new RetroAttribution({ graph, logger: { warn: warnSpy ?? noopWarn }, ...(extra as never) });
}

describe("v6.7.0 attributeMultiHop — 映射（§8 #1-#5）", () => {
  it("#1 链 → records：maxUpstream 截断后 3 条，regressionBatchId 批内共享", () => {
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }).attributeMultiHop(outcome());
    expect(records).toHaveLength(3);
    expect(new Set(records.map((r) => r.regressionBatchId)).size).toBe(1);
    expect(records[0].regressionBatchId).toBeDefined();
  });

  it("#2 upstreamNodeId/lineageEdges 投影：含跨 run depends-on 进入边", () => {
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10, maxUpstream: 5 }).attributeMultiHop(outcome());
    expect(records.map((r) => r.upstreamNodeId)).toContain("run:old:pipeline:pA");
    // pA 根（old run）的进入边 = 跨 run 边（from=new pB 根 → to=old pA 根，d5）
    const oldRec = records.find((r) => r.upstreamNodeId === "run:old:pipeline:pA")!;
    expect(oldRec.lineageEdges).toContainEqual({
      subject: "run:new:pipeline:pB", predicate: "depends-on", object: "run:old:pipeline:pA", depth: 5,
    });
    // pB 根的进入边 = 链头边（t1 depends-on pB 根）
    const rootRec = records.find((r) => r.upstreamNodeId === "run:new:pipeline:pB")!;
    expect(rootRec.lineageEdges[0]).toMatchObject({ subject: "run:new:pipeline:pB:t1", object: "run:new:pipeline:pB", depth: 4 });
    const t3 = records.find((r) => r.upstreamNodeId === "run:new:pipeline:pB:t3")!;
    expect(t3.lineageEdges[0]).toMatchObject({ subject: "run:new:pipeline:pB:t4", object: "run:new:pipeline:pB:t3", depth: 1 });
  });

  it("#3 chain 摘要形状：全链投影（nodeId/depth/suspicionScore/bases），无 truncated 字段（未截断）", () => {
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10, maxUpstream: 5 }).attributeMultiHop(outcome());
    const chain = records[0].chain!;
    expect(chain).toHaveLength(5);
    expect(chain.every((l) => typeof l.suspicionScore === "number" && Array.isArray(l.bases))).toBe(true);
    expect(chain.some((l) => "truncated" in l)).toBe(false);
    // bases 投影含 basis 名（graph 默认判据）
    expect(chain.some((l) => l.bases.some((b) => b.basis === "no_evidence_anchor"))).toBe(true);
  });

  it("#4 chainIndex = 排序后位次（0 起）", () => {
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }).attributeMultiHop(outcome());
    expect(records.map((r) => r.chainIndex)).toEqual([0, 1, 2]);
  });

  it("#5 mode = multi-hop", () => {
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }).attributeMultiHop(outcome());
    expect(records.every((r) => r.mode === "multi-hop")).toBe(true);
  });
});

describe("v6.7.0 — 排序/截断（§8 #6-#8）", () => {
  it("#6 suspicionScore 降序 + maxUpstream 截断：0.5 分的 t1 让位，取 0.7 组前三（depth 升序）", () => {
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }).attributeMultiHop(outcome());
    expect(records.map((r) => r.upstreamNodeId)).toEqual([
      "run:new:pipeline:pB:t3", // d1, 0.7
      "run:new:pipeline:pB:t2", // d2, 0.7
      "run:new:pipeline:pB",    // d4, 0.7
    ]);
  });

  it("#7 同分稳定序：两次调用逐字一致（depth 升序 → nodeId 字典序）", () => {
    const retro = makeRetro(mkNamespaceGraph(), { maxDepth: 10, maxUpstream: 5 });
    const a = retro.attributeMultiHop(outcome());
    const b = retro.attributeMultiHop(outcome());
    expect(a.map((r) => [r.upstreamNodeId, r.penalty, r.chainIndex])).toEqual(
      b.map((r) => [r.upstreamNodeId, r.penalty, r.chainIndex])
    );
    // 同分组的 depth 升序：t3(d1) < t2(d2) < pB(d4) < pA(d5)，t1(0.5) 垫底
    expect(a.map((r) => r.upstreamNodeId).slice(0, 4)).toEqual([
      "run:new:pipeline:pB:t3", "run:new:pipeline:pB:t2", "run:new:pipeline:pB", "run:old:pipeline:pA",
    ]);
    expect(a[4].upstreamNodeId).toBe("run:new:pipeline:pB:t1");
  });

  it("#8 graph 侧 truncated 标志透传进 chain 摘要（中间节点 fanout 9 > 默认界 8）", () => {
    // graph 语义（regression.ts:293-296）：truncated 加在被截断节点自己的 link 上；
    // root 自身不在链 → 需把 fanout 挂在中间节点 m（m 在 d1 有 link）
    const g = new InMemoryGraphStore();
    const tx = g.beginTx();
    for (const n of ["anchor-x", "mid-m"]) tx.addNode({ id: n, type: "task", attrs: { name: n }, provenance: prov });
    for (let i = 1; i <= 9; i++) {
      const id = `fan-${i}`;
      tx.addNode({ id, type: "task", attrs: { name: id }, provenance: prov });
      tx.addEdge({ from: "mid-m", to: id, predicate: "depends-on", status: "active", provenance: prov });
    }
    tx.addEdge({ from: "anchor-x", to: "mid-m", predicate: "depends-on", status: "active", provenance: prov });
    tx.commit();
    const records = makeRetro(g, { maxDepth: 2, maxUpstream: 16 }).attributeMultiHop(outcome({ metadata: { graphNodeId: "anchor-x" } }));
    expect(records.length).toBeGreaterThan(0);
    const mLink = records[0].chain!.find((l) => l.nodeId === "mid-m")!;
    expect(mLink.truncated).toBe(true);
  });
});

describe("v6.7.0 — 衰减/clamp（§8 #9-#15，suspicionScore 不进 reward）", () => {
  const full = (retro: RetroAttribution) => retro.attributeMultiHop(outcome());
  const penaltyOf = (records: ReturnType<RetroAttribution["attributeMultiHop"]>, id: string) =>
    records.find((r) => r.upstreamNodeId === id)!.penalty;

  it("#9 penalty = -UNIT×count×discount^depth（d1/d2/d4/d5 断言，round3）", () => {
    const records = full(makeRetro(mkNamespaceGraph(), { maxDepth: 10, maxUpstream: 5 }));
    expect(penaltyOf(records, "run:new:pipeline:pB:t3")).toBe(-0.1);      // 0.1×2×0.5^1
    expect(penaltyOf(records, "run:new:pipeline:pB:t2")).toBe(-0.05);     // 0.5^2
    expect(penaltyOf(records, "run:new:pipeline:pB")).toBe(-0.012);       // 0.0125 → round3（Math.round 向 +∞）
    expect(penaltyOf(records, "run:old:pipeline:pA")).toBe(-0.006);       // 0.00625 → round3
  });

  it("#10 单跳退化等价：depth=1 多跳 penalty == v6.6.0 attribute() 公式值", () => {
    const o = outcome({ metadata: { graphNodeId: "task-x" } });
    const multi = new RetroAttribution({ graph: mkSingleHopGraph(), maxDepth: 3, logger: { warn: noopWarn } }).attributeMultiHop(o);
    const single = new RetroAttribution({ graph: mkSingleHopGraphV66(), logger: { warn: noopWarn } })
      .attribute(o);
    expect(single).toHaveLength(1);
    expect(multi).toHaveLength(1);
    expect(multi[0].penalty).toBe(single[0].penalty); // 同为 -0.1×2×0.5 = -0.1
  });

  it("#11 自定义 discount 生效（0.3）", () => {
    const records = full(makeRetro(mkNamespaceGraph(), { maxDepth: 10, discount: 0.3 }));
    expect(penaltyOf(records, "run:new:pipeline:pB:t3")).toBeCloseTo(-0.1 * regressed * 0.3, 6);
  });

  it("#12 round3：非整值舍入（含 sub-0.0005 归零）", () => {
    const records = full(makeRetro(mkNamespaceGraph(), { maxDepth: 10, maxUpstream: 5, discount: 0.3 }));
    // d4: 0.1×2×0.3^4 = 0.00162 → -0.002；d5: 0.000486 → round3 归零（-0）
    expect(penaltyOf(records, "run:new:pipeline:pB")).toBe(-0.002);
    expect(Math.abs(penaltyOf(records, "run:old:pipeline:pA"))).toBeLessThan(0.001);
  });

  it("#13 clamp 默认参数不触发：Σ=0.162 < cap=0.4，penalty 原样", () => {
    const records = full(makeRetro(mkNamespaceGraph(), { maxDepth: 10 }));
    const total = records.reduce((s, r) => s + Math.abs(r.penalty), 0);
    expect(total).toBeCloseTo(0.1 + 0.05 + 0.012, 6); // round3 后 0.162
    expect(total).toBeLessThan(0.4);
  });

  it("#14 clamp 超限等比缩放：Σ 封顶 cap，链形比例保持", () => {
    const records = full(makeRetro(mkNamespaceGraph(), { maxDepth: 10, maxUpstream: 5, discount: 0.9 }));
    const total = records.reduce((s, r) => s + Math.abs(r.penalty), 0);
    expect(total).toBeLessThanOrEqual(0.4 + 1e-9);
    const [p1, p2] = records.map((r) => Math.abs(r.penalty));
    // 等比缩放：任意两条惩罚之比与缩放前一致（round3 容差内）
    const raw1 = Math.pow(0.9, 1), raw2 = Math.pow(0.9, 2);
    expect(p2 / p1).toBeCloseTo(raw2 / raw1, 2);
  });

  it("#15 clamp 触发时恰一条 warn（含缩放比）", () => {
    const spy = vi.fn();
    full(makeRetro(mkNamespaceGraph(), { maxDepth: 10, maxUpstream: 5, discount: 0.9 }, spy));
    const clamps = spy.mock.calls.map((c) => String(c[0])).filter((m) => m.includes("clamped"));
    expect(clamps).toHaveLength(1);
    expect(clamps[0]).toMatch(/scale=0\.\d+/);
  });
});

describe("v6.7.0 — 降级矩阵（§8 #16-#21）", () => {
  it("#16 D1 graph 缺失 → [] + warn", () => {
    const spy = vi.fn();
    const retro = new RetroAttribution({ logger: { warn: spy } });
    expect(retro.attributeMultiHop(outcome())).toEqual([]);
    expect(spy.mock.calls[0][0]).toContain("no graph or anchor");
  });

  it("#17 D2 anchor 缺失 → [] + warn", () => {
    const spy = vi.fn();
    const retro = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }, spy);
    expect(retro.attributeMultiHop(outcome({ metadata: {} }))).toEqual([]);
    expect(spy.mock.calls[0][0]).toContain("no graph or anchor");
  });

  it("#18 D3 API 缺失 → legacy-single-hop 降级（探测 seam 注入），records 带 mode 标记", () => {
    class NoApiRetro extends RetroAttribution {
      protected override hasMultiHopApi(): boolean { return false; }
    }
    const g = mkV66FallbackGraph(); // queryLineage backward 默认谓词可走（derived-from）
    const spy = vi.fn();
    const records = new NoApiRetro({ graph: g, logger: { warn: spy } }).attributeMultiHop(outcome({ metadata: { graphNodeId: "task-r" } }));
    expect(records.length).toBeGreaterThan(0);
    expect(records.every((r) => r.mode === "legacy-single-hop")).toBe(true);
    expect(records[0].regressionBatchId).toBeDefined();
    expect(spy.mock.calls.some((c) => String(c[0]).includes("legacy-single-hop"))).toBe(true);
  });

  it("#19 D4 查询抛错 → 降级单跳再抛错 → []（永不 throw）", () => {
    const boom: GraphStore = {
      getNode: () => { throw new Error("store broken"); },
      getEdge: () => undefined,
      beginTx: () => { throw new Error("no tx"); },
      nodes: () => { throw new Error("store broken"); },
      edges: function* () {},
      outEdges: () => { throw new Error("store broken"); },
      inEdges: () => { throw new Error("store broken"); },
    };
    const spy = vi.fn();
    const retro = makeRetro(boom, {}, spy);
    expect(retro.attributeMultiHop(outcome())).toEqual([]);
    expect(spy.mock.calls.some((c) => String(c[0]).includes("multi-hop trace failed"))).toBe(true);
  });

  it("#20 D5 start-not-found / 空链 → 降级单跳（warn），同图单跳也空 → []", () => {
    const spy = vi.fn();
    const retro = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }, spy);
    const records = retro.attributeMultiHop(outcome({ metadata: { graphNodeId: "ghost-node" } }));
    expect(records).toEqual([]);
    expect(spy.mock.calls.some((c) => String(c[0]).includes("legacy-single-hop"))).toBe(true);
  });

  it("#21 D7 精化跳过不阻塞：命名空间图 + referenceRunId → 多跳照常、无 firstDivergence、warn 含 namespaced", () => {
    const spy = vi.fn();
    const rc: HostRunContext = { failedRunId: "pB", referenceRunId: "pA" };
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }, spy).attributeMultiHop(outcome(), rc);
    expect(records.length).toBeGreaterThan(0);
    expect(records.every((r) => r.firstDivergence === undefined)).toBe(true);
    expect(spy.mock.calls.some((c) => String(c[0]).includes("namespaced"))).toBe(true);
  });
});

describe("v6.7.0 — firstDivergence（§8 #22-#23，裁决 #1 仅标记）", () => {
  it("#22 非命名空间图 status-differ 命中：root 链项标 true，惩罚不变，mode 不变", () => {
    const retro = makeRetro(mkLegacyDivergenceGraph());
    const records = retro.attributeMultiHop(
      outcome({ metadata: { graphNodeId: "pipeline:fB:unit-test" } }),
      { failedRunId: "fB", referenceRunId: "fA" }
    );
    const marked = records.filter((r) => r.firstDivergence === true);
    expect(marked).toHaveLength(1);
    expect(marked[0].upstreamNodeId).toBe("pipeline:fB:implementation");
    expect(marked[0].mode).toBe("multi-hop");
    expect(marked[0].penalty).toBe(-0.1); // 仅标记：depth=1 惩罚照常（裁决 #1）
  });

  it("#23 P4 防静默误判：命名空间图跳过精化（warn namespaced），不产生 firstDivergence", () => {
    const spy = vi.fn();
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }, spy).attributeMultiHop(
      outcome(),
      { failedRunId: "pB", referenceRunId: "pA" }
    );
    expect(records.every((r) => r.firstDivergence === undefined)).toBe(true);
    expect(spy.mock.calls.some((c) => String(c[0]).includes("namespaced"))).toBe(true);
  });
});

describe("v6.7.0 — 幂等 L2-L4（§8 #24-#27）", () => {
  function batchRecords(batchId: string): Parameters<RetroStore["recordAll"]>[number] {
    const retro = makeRetro(mkNamespaceGraph(), { maxDepth: 10 });
    const records = retro.attributeMultiHop(outcome(), { eventId: batchId });
    return records;
  }

  it("#24 L2 批去重：同 batchId 二次 recordAll → 0 新增 + warn", () => {
    const spy = vi.fn();
    const store = new RetroStore({ logger: { warn: spy } });
    expect(store.recordAll(batchRecords("evt-1"))).toBe(3);
    expect(store.recordAll(batchRecords("evt-1"))).toBe(0); // 重放整批拒收
    expect(spy.mock.calls.some((c) => String(c[0]).includes("already recorded"))).toBe(true);
    expect(store.count()).toBe(3);
  });

  it("#25 L3 集成序：recordAll 返回 0 ⇒ 跳过 apply ⇒ 权重不变", () => {
    const store = new RetroStore({ logger: { warn: noopWarn } });
    const updater = new PolicyUpdater();
    const policy: Policy = { weights: { "run:new:pipeline:pB:t3": 0.5 }, updatedAt: 0 };
    const apply = (records: Parameters<RetroStore["recordAll"]>[number]) => {
      if (store.recordAll(records) === 0) return 0; // 集成序：已应用过 → 跳过
      return updater.applyAttribution(policy, records);
    };
    const first = batchRecords("evt-2");
    expect(apply(first)).toBe(3);
    const before = policy.weights[first[0].upstreamAction ?? first[0].upstreamNodeId];
    expect(apply(batchRecords("evt-2"))).toBe(0); // 重放：0 新增 → 不折算
    expect(policy.weights[first[0].upstreamAction ?? first[0].upstreamNodeId]).toBe(before);
  });

  it("#26 L4 强模式重放：宿主 eventId 固定 → 两次归因同 batchId → store 拒收", () => {
    const a = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }).attributeMultiHop(outcome(), { eventId: "evt-3" });
    const b = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }).attributeMultiHop(outcome(), { eventId: "evt-3" });
    expect(a[0].regressionBatchId).toBe("evt-3");
    expect(b[0].regressionBatchId).toBe("evt-3");
    const store = new RetroStore({ logger: { warn: noopWarn } });
    expect(store.recordAll(a)).toBe(3);
    expect(store.recordAll(b)).toBe(0);
  });

  it("#27 applyAttribution 多 record 同事件折算：逐条 delta、保底 0、返回折算数", () => {
    const records = makeRetro(mkNamespaceGraph(), { maxDepth: 10 }).attributeMultiHop(outcome());
    const updater = new PolicyUpdater();
    const policy: Policy = { weights: {}, updatedAt: 0 };
    const applied = updater.applyAttribution(policy, records);
    expect(applied).toBe(3);
    for (const rec of records) {
      const action = rec.upstreamAction ?? rec.upstreamNodeId;
      const w = policy.weights[action];
      expect(w).toBeGreaterThanOrEqual(0); // Math.max(0,·) 保底
      expect(w).toBeCloseTo(Math.max(0, 0.5 + 0.1 * (rec.penalty - 0.5)), 6);
    }
  });
});

// ── fixtures（v6.6.0 谓词面：derived-from/evidenced-by，供 D3 降级与 #10 等价）──

function mkV66FallbackGraph(): InMemoryGraphStore {
  const g = new InMemoryGraphStore();
  const tx = g.beginTx();
  for (const n of ["task-r", "decision-d1", "decision-d2"]) tx.addNode({ id: n, type: "task", attrs: { name: n }, provenance: prov });
  tx.addEdge({ from: "task-r", to: "decision-d1", predicate: "derived-from", status: "active", provenance: prov });
  tx.addEdge({ from: "task-r", to: "decision-d2", predicate: "derived-from", status: "active", provenance: prov });
  tx.commit();
  return g;
}

function mkSingleHopGraphV66(): InMemoryGraphStore {
  const g = new InMemoryGraphStore();
  const tx = g.beginTx();
  for (const n of ["task-x", "decision-d1"]) tx.addNode({ id: n, type: "task", attrs: { name: n }, provenance: prov });
  tx.addEdge({ from: "task-x", to: "decision-d1", predicate: "derived-from", status: "active", provenance: prov });
  tx.commit();
  return g;
}
