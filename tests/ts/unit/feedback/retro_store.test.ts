/**
 * claw-rl v6.6.0 (T2) — RetroStore JSON 落盘测试（§4.4）
 * 全部真实落盘用例注入 tmpdir；NODE_ENV=test 缺省路径守卫单独验证。
 */
import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { RetroStore } from "../../../../src/feedback/retro_store.js";
import type { AttributionRecord } from "../../../../src/feedback/retro_attribution.js";

function makeRecord(id = "evt-1"): AttributionRecord {
  return {
    regressionEventId: id,
    downstreamTaskId: "task-x",
    regressedCount: 2,
    upstreamNodeId: "decision-d1",
    lineageEdges: [{ subject: "task-x", predicate: "derived-from", object: "decision-d1", depth: 1 }],
    discount: 0.5,
    penalty: -0.1,
    recordedAt: 1720000000000,
  };
}

describe("RetroStore (v6.6.0 T2)", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rl-retro-store-"));
  const file = path.join(dir, "attributions.json");

  it("starts empty when file does not exist", () => {
    const s = new RetroStore({ file: path.join(dir, "missing.json") });
    expect(s.all()).toEqual([]);
    expect(s.count()).toBe(0);
  });

  it("recordAll persists and returns newly added count", () => {
    const s = new RetroStore({ file });
    expect(s.recordAll([makeRecord("e1"), makeRecord("e2")])).toBe(2);
    expect(s.count()).toBe(2);
  });

  it("deduplicates by regressionEventId (idempotent replay)", () => {
    const s = new RetroStore({ file });
    expect(s.recordAll([makeRecord("e1")])).toBe(0); // e1 已存在
    expect(s.count()).toBe(2);
    const fresh = new RetroStore({ file });
    expect(fresh.count()).toBe(2); // 重载后无重复
  });

  it("survives reload (JSON on disk is the fact source)", () => {
    const reloaded = new RetroStore({ file });
    expect(reloaded.all()).toHaveLength(2);
    expect(reloaded.all()[0]).toMatchObject({ downstreamTaskId: "task-x", penalty: -0.1 });
  });

  it("skips malformed records (no regressionEventId)", () => {
    const s = new RetroStore({ file });
    expect(s.recordAll([{ ...makeRecord("ok-1") }, { penalty: -1 } as unknown as AttributionRecord])).toBe(1);
    expect(s.count()).toBe(3);
  });

  it("count and all() reflect only stored records", () => {
    const s = new RetroStore({ file });
    expect(s.all()).toHaveLength(s.count());
  });
});

describe("RetroStore NODE_ENV=test 守卫", () => {
  it("default path without injection → memory-only (no shared-workspace writes)", () => {
    const target = path.join(process.cwd(), ".devclaw", "rl-retro-attributions.json");
    const existedBefore = fs.existsSync(target);
    const s = new RetroStore();
    s.recordAll([makeRecord("guard-1")]);
    expect(s.count()).toBe(1); // 内存态完整
    expect(s.all()).toHaveLength(1);
    if (!existedBefore) {
      expect(fs.existsSync(target)).toBe(false); // 绝不落盘到共享 workspace
    }
  });
});
