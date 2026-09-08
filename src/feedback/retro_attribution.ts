/**
 * claw-rl v6.6.0 (T2) — 回归滞后归因（claw-graph 协同，§4）
 *
 * 触发条件（定义"回归事件"，§4.2）：TaskOutcome.precisionFace 存在且
 * testsRegressed > 0——与 success 正交（success=true 且 testsRegressed>0 同样
 * 是回归事件，防"实现新功能但引入回归"被 success 掩蔽）。该判定在入口
 * 独立于 derive2d。
 *
 * 图语义（claw-graph 实装，maxDepth:1）= 从 start 沿 backward 默认谓词
 * （derived-from ∪ evidenced-by）恰好一跳的直接上游：outEdges 的 object 端
 * 即源头（from=派生物, to=source/evidence, Karpathy 风格）。
 * rl 只记账不复制图数据：graph 由宿主注入，缺失即降级（warn + 空 records）。
 */
import { randomUUID } from "node:crypto";
import { queryLineage, type GraphStore } from "claw-graph";
import { REGRESSION_DISCOUNT_DEFAULT, REGRESSION_PENALTY_UNIT } from "../reward/constants.js";
import type { TaskOutcome } from "./types.js";

/** §4.1 — 单条回归归因记录（审计面：可回滚可查，store 为事实源） */
export interface AttributionRecord {
  /** 回归事件 id（本组件生成，randomUUID） */
  regressionEventId: string;
  /** 下游回归任务（即触发查询的 taskId） */
  downstreamTaskId: string;
  /** 回归证据摘要：来自 precisionFace 差分 */
  regressedCount: number;
  /** 上游决策点（graph 节点 id，backward 查询返回的 object 端源头） */
  upstreamNodeId: string;
  /** 决策点标识（host 侧 action/决策文本关联，供 PolicyUpdater 折算权重） */
  upstreamAction?: string;
  /** lineage 路径证据：直接上游边（含谓词/depth，可审计可回滚，R3） */
  lineageEdges: Array<{ subject: string; predicate: string; object: string; depth: number }>;
  /** 距离衰减系数（本版仅单跳：discount^1，默认 0.5） */
  discount: number;
  /** 惩罚值（负 reward，供 applyAttribution） */
  penalty: number;
  /** 事件时间戳 */
  recordedAt: number;
}

export interface RetroAttributionOptions {
  /** 宿主注入 GraphStore；缺失 = 降级模式（rl 不建图数据，裁决 #4） */
  graph?: GraphStore;
  /** 距离衰减，默认 REGRESSION_DISCOUNT_DEFAULT (0.5) */
  discount?: number;
  /** 单个回归事件最多折算的上游数（防摊薄），默认 3 */
  maxUpstream?: number;
  logger?: Pick<Console, "warn">;
}

export class RetroAttribution {
  private graph?: GraphStore;
  private discount: number;
  private maxUpstream: number;
  private logger: Pick<Console, "warn">;

  constructor(opts: RetroAttributionOptions = {}) {
    this.graph = opts.graph;
    this.discount = opts.discount ?? REGRESSION_DISCOUNT_DEFAULT;
    this.maxUpstream = opts.maxUpstream ?? 3;
    this.logger = opts.logger ?? console;
  }

  /**
   * 对一次任务完成做回归归因。非回归事件 / graph 缺失 / anchor 缺失 /
   * 查询抛错 → warn 日志 + 空 records（降级纪律：主反馈环不受影响）。
   */
  attribute(outcome: TaskOutcome): AttributionRecord[] {
    const face = outcome.precisionFace;
    const anchor = outcome.metadata?.graphNodeId;
    if (!face || !(face.testsRegressed > 0)) return []; // 非回归事件（含无 precisionFace）
    if (!this.graph || typeof anchor !== "string" || !anchor) {
      this.warn(`[claw-rl] retro-attribution skipped: no graph or anchor (taskId=${outcome.taskId})`);
      return [];
    }
    let result: { nodes: string[]; edges: Array<{ subject: string; predicate: string; object: string; depth: number }> };
    try {
      result = queryLineage(this.graph, { start: anchor, direction: "backward", maxDepth: 1 });
    } catch (err) {
      this.warn(`[claw-rl] retro-attribution query failed: ${String(err)}`);
      return [];
    }
    const recordedAt = Date.now();
    // nodes 为 BFS 序；每条 = 一个直接上游决策点（object 端源头）
    return result.nodes.slice(0, this.maxUpstream).map(nodeId => ({
      regressionEventId: randomUUID(),
      downstreamTaskId: outcome.taskId,
      regressedCount: face.testsRegressed,
      upstreamNodeId: nodeId,
      // upstreamAction 由 host 侧关联（record 结构预留）；attribute 只记账图证据
      lineageEdges: result.edges
        .filter(e => e.object === nodeId)
        .map(e => ({ subject: e.subject, predicate: e.predicate, object: e.object, depth: e.depth })),
      discount: this.discount,
      penalty: Math.round(-this.discount * face.testsRegressed * REGRESSION_PENALTY_UNIT * 1000) / 1000,
      recordedAt,
    }));
  }

  private warn(msg: string): void { this.logger.warn(msg); }
}
