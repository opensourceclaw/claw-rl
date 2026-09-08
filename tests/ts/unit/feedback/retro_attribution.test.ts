/**
 * claw-rl v6.6.0 (T2) — RetroAttribution 回归归因测试（§4）
 * 图 fixture 语义（claw-graph 实装）：边方向 from=派生物/child, to=source/evidence；
 * backward maxDepth:1 = start 出边（derived-from ∪ evidenced-by）的 object 端直接上游。
 */
import { describe, it, expect, vi } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { InMemoryGraphStore } from "claw-graph";
import { RetroAttribution } from "../../../../src/feedback/retro_attribution.js";
import { RetroStore } from "../../../../src/feedback/retro_store.js";
import { PolicyUpdater, type Policy } from "../../../../src/learning-loop/policy-updater.js";
import { TaskCompletionHook } from "../../../../src/hooks/TaskCompletionHook.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

const prov = { actor: "test", action: "add", time: new Date().toISOString() };

/** 图：task-r1（触发任务）→ 直接上游 decision-d1/d2（derived-from）+ doc-e1（evidenced-by）；
 *  decision-d2 → legacy-doc（depth=2 诱惑链，验证 maxDepth:1 截断）。 */
function makeGraph(): InMemoryGraphStore {
  const g = new InMemoryGraphStore();
  const tx = g.beginTx();
  for (const n of ["task-r1", "decision-d1", "decision-d2", "doc-e1", "legacy-doc"]) {
    tx.addNode({ id: n, type: "task", attrs: { name: n }, provenance: prov });
  }
  tx.addEdge({ from: "task-r1", to: "decision-d1", predicate: "derived-from", status: "active", provenance: prov });
  tx.addEdge({ from: "task-r1", to: "decision-d2", predicate: "derived-from", status: "active", provenance: prov });
  tx.addEdge({ from: "task-r1", to: "doc-e1", predicate: "evidenced-by", status: "active", provenance: prov });
  tx.addEdge({ from: "decision-d2", to: "legacy-doc", predicate: "evidenced-by", status: "active", provenance: prov });
  tx.commit();
  return g;
}

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return {
    taskId: "task-r1",
    success: true,
    durationMs: 60000,
    metadata: { graphNodeId: "task-r1" },
    precisionFace: { testsImproved: 0, testsRegressed: 2 },
    ...partial,
  };
}

describe("RetroAttribution (v6.6.0 T2)", () => {
  const graph = makeGraph();

  describe("触发条件", () => {
    it("no precisionFace → no records (not a regression event)", () => {
      const retro = new RetroAttribution({ graph });
      const o = outcome(); delete (o as { precisionFace?: unknown }).precisionFace;
      expect(retro.attribute(o)).toEqual([]);
    });

    it("testsRegressed = 0 → no records", () => {
      const retro = new RetroAttribution({ graph });
      expect(retro.attribute(outcome({ precisionFace: { testsImproved: 5, testsRegressed: 0 } }))).toEqual([]);
    });

    it("success=true with testsRegressed>0 IS a regression event (orthogonal to success)", () => {
      const retro = new RetroAttribution({ graph });
      expect(retro.attribute(outcome({ success: true })).length).toBeGreaterThan(0);
    });

    it("failure with testsRegressed>0 also triggers", () => {
      const retro = new RetroAttribution({ graph });
      expect(retro.attribute(outcome({ success: false })).length).toBeGreaterThan(0);
    });
  });

  describe("记录产出", () => {
    it("maps each direct upstream node to a record (BFS order, no depth-2)", () => {
      const retro = new RetroAttribution({ graph });
      const records = retro.attribute(outcome());
      // task-r1 的直接上游 = decision-d1, decision-d2, doc-e1；legacy-doc 在 depth2 不返回
      expect(records.map(r => r.upstreamNodeId)).toEqual(["decision-d1", "decision-d2", "doc-e1"]);
    });

    it("fills every AttributionRecord field", () => {
      const retro = new RetroAttribution({ graph });
      const [rec] = retro.attribute(outcome());
      expect(rec.downstreamTaskId).toBe("task-r1");
      expect(rec.regressedCount).toBe(2);
      expect(rec.upstreamNodeId).toBe("decision-d1");
      expect(rec.lineageEdges).toEqual([
        { subject: "task-r1", predicate: "derived-from", object: "decision-d1", depth: 1 },
      ]);
      expect(rec.discount).toBe(0.5);
      expect(rec.penalty).toBe(-0.1); // -0.5 × 2 × 0.1
      expect(rec.recordedAt).toBeGreaterThan(0);
      expect(typeof rec.regressionEventId).toBe("string");
    });

    it("assigns a unique regressionEventId per record", () => {
      const retro = new RetroAttribution({ graph });
      const ids = retro.attribute(outcome()).map(r => r.regressionEventId);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("evidenced-by edges are attributed too (with their predicate preserved)", () => {
      const retro = new RetroAttribution({ graph });
      const doc = retro.attribute(outcome()).find(r => r.upstreamNodeId === "doc-e1")!;
      expect(doc.lineageEdges[0].predicate).toBe("evidenced-by");
    });

    it("respects custom discount (penalty scales)", () => {
      const retro = new RetroAttribution({ graph, discount: 0.8 });
      const [rec] = retro.attribute(outcome({ precisionFace: { testsImproved: 0, testsRegressed: 3 } }));
      expect(rec.discount).toBe(0.8);
      expect(rec.penalty).toBe(-0.24); // -0.8 × 3 × 0.1
    });

    it("maxUpstream caps records per event (anti-dilution)", () => {
      const retro = new RetroAttribution({ graph, maxUpstream: 2 });
      expect(retro.attribute(outcome())).toHaveLength(2);
    });
  });

  describe("降级路径（不阻塞主反馈环）", () => {
    it("no graph → warn + empty", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const retro = new RetroAttribution();
        expect(retro.attribute(outcome())).toEqual([]);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("no graph or anchor"));
      } finally { warnSpy.mockRestore(); }
    });

    it("anchor missing → warn + empty (does not guess ids)", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const retro = new RetroAttribution({ graph });
        expect(retro.attribute(outcome({ metadata: {} }))).toEqual([]);
        expect(retro.attribute(outcome({ metadata: { graphNodeId: 42 } }))).toEqual([]);
        expect(retro.attribute(outcome({ metadata: undefined }))).toEqual([]);
        expect(warnSpy).toHaveBeenCalledTimes(3);
      } finally { warnSpy.mockRestore(); }
    });

    it("query throws → warn + empty (degraded, cycle unaffected)", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const exploding = { outEdges: () => { throw new Error("graph exploded"); } };
        const retro = new RetroAttribution({ graph: exploding as unknown as InMemoryGraphStore });
        expect(retro.attribute(outcome())).toEqual([]);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("query failed"));
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("graph exploded"));
      } finally { warnSpy.mockRestore(); }
    });
  });
});

describe("TaskCompletionHook 旁路接线（裁决 #5 接线面可用性）", () => {
  it("host onComplete listener wires attribute → store → applyAttribution", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rl-retro-hook-"));
    const store = new RetroStore({ file: path.join(dir, "attributions.json") });
    const updater = new PolicyUpdater();
    const policy: Policy = { weights: { "decision-d1": 0.5, "decision-d2": 0.5 }, updatedAt: 0 };
    const retro = new RetroAttribution({ graph: makeGraph(), maxUpstream: 2 });

    const hook = new TaskCompletionHook();
    hook.onComplete((entry) => {
      const records = retro.attribute(entry.rawOutcome);
      if (records.length > 0) {
        store.recordAll(records);
        updater.applyAttribution(policy, records);
      }
    });

    const entry = hook.complete(outcome());
    expect(entry).toBeDefined();
    expect(store.count()).toBe(2); // decision-d1 + decision-d2（maxUpstream 2）
    // 惩罚 -0.1：0.5 + 0.1·(-0.1-0.5) = 0.44
    expect(policy.weights["decision-d1"]).toBeCloseTo(0.44, 10);
    expect(policy.weights["decision-d2"]).toBeCloseTo(0.44, 10);
    // 落盘可重载（store 是事实源）
    const reloaded = new RetroStore({ file: path.join(dir, "attributions.json") });
    expect(reloaded.count()).toBe(2);
  });
});
