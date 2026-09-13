/**
 * claw-rl v6.6.0 (T2) / v6.7.0 — 回归滞后归因（claw-graph 协同，§4）
 *
 * v6.6.0：`attribute()` 单跳滞后归因——queryLineage backward 恰好一跳（行为冻结，
 * 回归保障面）；graph 由宿主注入，缺失即降级（warn + 空 records），rl 不建图。
 *
 * v6.7.0：`attributeMultiHop()` 跨 run 多跳——claw-graph `traceRegressionPropagation`
 * （depends-on 谓词、suspect 排序、maxDepth/candidates/fanout 界）。设计权威
 * `docs/design/v6.7.0-attribution-upgrade-design.md`（design-review APPROVED 2026-09-13，
 * 5 项裁决）：惩罚 = UNIT × regressed × discount^depth、批级 clamp 等比缩放、
 * suspicionScore 只排序不进 reward（R3 硬边界）、claw-graph 缺失/链不可得降级
 * legacy-single-hop、locateFirstDivergence 仅在非命名空间图上经 P1-P4 预检启用。
 *
 * R3（claw-graph regression.ts 头注释）：suspicionScore 是 RISK-flavored
 * （高 = 更可疑）——本模块只用于排序与截断，绝不乘入 penalty/reward。
 */
import { randomUUID } from "node:crypto";
import {
  locateFirstDivergence,
  queryLineage,
  traceRegressionPropagation,
  type GraphStore,
  type PropagationChain,
} from "claw-graph";
import {
  REGRESSION_BATCH_PENALTY_CAP_MULTIPLIER,
  REGRESSION_DISCOUNT_DEFAULT,
  REGRESSION_PENALTY_UNIT,
} from "../reward/constants.js";
import type { TaskOutcome } from "./types.js";

/** v6.7.0 — 宿主 run 上下文（全部宿主供给，rl 只透传审计，不判定 run 成败）。 */
export interface HostRunContext {
  /** 回归 run 的 pipelineId（宿主语义） */
  failedRunId?: string;
  /** 参考 run 的 pipelineId（宿主声明"参照"；graph/rl 永不判定"成功"） */
  referenceRunId?: string;
  /** 幂等强模式：宿主事件键。供则 batchId = eventId（重放同键 → store 批去重拒收 → 不叠加）；
   *  不供则 batchId 随机（弱幂等：重放视为新事件，不识别） */
  eventId?: string;
}

/** §4.1 — 单条回归归因记录（审计面：可回滚可查，store 为事实源） */
export interface AttributionRecord {
  /** 回归事件 id（批内唯一：`${batchId}-${i}`；单跳 attribute() 仍 randomUUID） */
  regressionEventId: string;
  /** 下游回归任务（即触发查询的 taskId） */
  downstreamTaskId: string;
  /** 回归证据摘要：来自 precisionFace 差分 */
  regressedCount: number;
  /** 上游决策点（graph 节点 id；多跳下可为跨 run 命名空间节点） */
  upstreamNodeId: string;
  /** 决策点标识（host 侧 action/决策文本关联，供 PolicyUpdater 折算权重） */
  upstreamAction?: string;
  /** lineage 路径证据：该上游节点的进入边（多跳下可含跨 run depends-on 边，R3） */
  lineageEdges: Array<{ subject: string; predicate: string; object: string; depth: number }>;
  /** 距离衰减系数（单跳 = discount^1；多跳 = discount^depth，默认 0.5） */
  discount: number;
  /** 惩罚值（负 reward，供 applyAttribution） */
  penalty: number;
  /** 事件时间戳 */
  recordedAt: number;
  // ── v6.7.0 扩展（全可选 additive；老 record 无这些字段 = legacy-single-hop 语义）──
  /** 同一次归因（一条链）共享；runContext.eventId 供则 = eventId（幂等强模式） */
  regressionBatchId?: string;
  /** 批内序号（0 起，suspicionScore 排序后） */
  chainIndex?: number;
  /** 全链摘要投影（R3：suspicionScore 只排序不进 reward）。每条 record 自带完整链（自包含审计单元） */
  chain?: Array<{
    nodeId: string;
    depth: number;
    suspicionScore: number;
    bases: Array<{ basis: string; reason?: string }>;
    truncated?: boolean;
  }>;
  /** 归因模式；缺省按 "legacy-single-hop" 解释（attribute() 产物不标，行为不变） */
  mode?: "multi-hop" | "legacy-single-hop";
  /** 首分歧精化命中标记（裁决 #1：仅标记不改惩罚） */
  firstDivergence?: boolean;
  /** 宿主 run 上下文透传（审计面；rl 不解释其语义） */
  runContext?: HostRunContext;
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

export interface MultiHopAttributionOptions extends RetroAttributionOptions {
  /** traceRegressionPropagation 的 maxDepth；缺省 = graph 默认界（REGRESSION_MAX_DEPTH） */
  maxDepth?: number;
}

type LineageEdgeSummary = AttributionRecord["lineageEdges"][number];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** metadata.runContext 形状校验（metadata 是 Record<string, unknown>，逐字段白名单提取）。 */
function readRunContext(metadata: Record<string, unknown> | undefined): HostRunContext {
  const raw = metadata?.runContext;
  if (!isRecord(raw)) return {};
  const out: HostRunContext = {};
  for (const key of ["failedRunId", "referenceRunId", "eventId"] as const) {
    const v = raw[key];
    if (typeof v === "string" && v.length > 0) out[key] = v;
  }
  return out;
}

function round3(x: number): number {
  return Math.round(x * 1000) / 1000;
}

export class RetroAttribution {
  private graph?: GraphStore;
  private discount: number;
  private maxUpstream: number;
  private maxDepth?: number;
  private logger: Pick<Console, "warn">;

  constructor(opts: RetroAttributionOptions = {}) {
    this.graph = opts.graph;
    this.discount = opts.discount ?? REGRESSION_DISCOUNT_DEFAULT;
    this.maxUpstream = opts.maxUpstream ?? 3;
    this.maxDepth = (opts as MultiHopAttributionOptions).maxDepth;
    this.logger = opts.logger ?? console;
  }

  /**
   * v6.6.0（T2）— 单跳归因（行为冻结，回归保障面）。非回归事件 / graph 缺失 /
   * anchor 缺失 / 查询抛错 → warn 日志 + 空 records（降级纪律：主反馈环不受影响）。
   */
  attribute(outcome: TaskOutcome): AttributionRecord[] {
    const face = outcome.precisionFace;
    const anchor = outcome.metadata?.graphNodeId;
    if (!face || !(face.testsRegressed > 0)) return []; // 非回归事件（含无 precisionFace）
    if (!this.graph || typeof anchor !== "string" || !anchor) {
      this.warn(`[claw-rl] retro-attribution skipped: no graph or anchor (taskId=${outcome.taskId})`);
      return [];
    }
    try {
      return this.singleHopRecords(outcome, face, anchor);
    } catch (err) {
      this.warn(`[claw-rl] retro-attribution query failed: ${String(err)}`);
      return [];
    }
  }

  /**
   * v6.7.0 — 跨 run 多跳归因（设计 §2/§3/§4/§5）。永不 throw：降级矩阵
   * D1-D8 全捕获，主反馈环不受影响；每次降级 warn 一次。
   *
   * 映射序：graph chain → suspicionScore 降序（同分 depth 升序 → nodeId 字典序，
   * 稳定防遍历抖动）→ maxUpstream 截断 → discount^depth 惩罚 → 批级 clamp（§3.2）。
   */
  attributeMultiHop(outcome: TaskOutcome, runContext?: HostRunContext): AttributionRecord[] {
    const face = outcome.precisionFace;
    const anchor = outcome.metadata?.graphNodeId;
    if (!face || !(face.testsRegressed > 0)) return []; // D0：非回归事件
    // D1/D2：graph / anchor 缺失（与 attribute() 同语义；多跳不构成例外）
    if (!this.graph || typeof anchor !== "string" || !anchor) {
      this.warn(`[claw-rl] multi-hop attribution skipped: no graph or anchor (taskId=${outcome.taskId})`);
      return [];
    }
    const rc: HostRunContext = { ...readRunContext(outcome.metadata), ...(runContext ?? {}) };
    const recordedAt = Date.now();
    const batchId = rc.eventId ?? randomUUID();

    // D3：多跳 API 缺失（^0.13.0 声明下理论不触发，防御宿主错装旧版）→ 特征探测
    if (!this.hasMultiHopApi()) {
      this.warn(`[claw-rl] traceRegressionPropagation unavailable; falling back to legacy-single-hop (taskId=${outcome.taskId})`);
      return this.legacyFallback(outcome, face, anchor, recordedAt, batchId, rc);
    }

    let chain: PropagationChain;
    try {
      chain = traceRegressionPropagation(this.graph, {
        failedNodeId: anchor,
        predicates: ["depends-on"], // 显式锚定，不随 graph 默认漂移（设计 §1.2 #5）
        ...(this.maxDepth !== undefined ? { maxDepth: this.maxDepth } : {}),
      });
    } catch (err) {
      // D4：查询抛错（含 assigned-to RangeError 防呆）→ 降级单跳
      this.warn(`[claw-rl] multi-hop trace failed: ${String(err)}; falling back to legacy-single-hop (taskId=${outcome.taskId})`);
      return this.legacyFallback(outcome, face, anchor, recordedAt, batchId, rc);
    }

    // D5：链不可得（start 不在图 / 空链）→ 降级单跳。
    // 实现期勘误（设计 D6 修正，探针实证 2026-09-13）：mode === "cluster-fallback"
    // 是 traceRegressionPropagation 的正常模式（first-divergence 模式仅出自
    // locateFirstDivergence 包装），不是降级信号——按 mode 降级会误杀全部多跳。
    if (chain.chainBroken?.reason === "start-not-found" || chain.chain.length === 0) {
      this.warn(`[claw-rl] multi-hop chain unavailable (reason=${chain.chainBroken?.reason ?? "empty"}); falling back to legacy-single-hop (taskId=${outcome.taskId})`);
      return this.legacyFallback(outcome, face, anchor, recordedAt, batchId, rc);
    }

    // 排序 + 截断（suspicionScore 只排序不进 reward，R3 硬边界）
    const sorted = [...chain.chain].sort((a, b) =>
      b.suspicionScore - a.suspicionScore || a.depth - b.depth || (a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0)
    );
    const picked = sorted.slice(0, this.maxUpstream);

    // 进入边索引（object 端 = 上游节点）：lineageEdges 摘要投影（含跨 run 边）
    const incoming = new Map<string, LineageEdgeSummary[]>();
    for (const e of chain.provenance) {
      const list = incoming.get(e.object) ?? [];
      list.push({ subject: e.subject, predicate: e.predicate, object: e.object, depth: e.depth });
      incoming.set(e.object, list);
    }

    const chainSummary = chain.chain.map((l) => ({
      nodeId: l.nodeId,
      depth: l.depth,
      suspicionScore: l.suspicionScore,
      bases: l.bases.map((b) => ({ basis: b.basis, ...(b.reason !== undefined ? { reason: b.reason } : {}) })),
      ...(l.truncated === true ? { truncated: true } : {}),
    }));

    let records: AttributionRecord[] = picked.map((link, i) => ({
      regressionEventId: `${batchId}-${i}`,
      downstreamTaskId: outcome.taskId,
      regressedCount: face.testsRegressed,
      upstreamNodeId: link.nodeId,
      lineageEdges: incoming.get(link.nodeId) ?? [],
      discount: this.discount,
      // §3.1：penalty = UNIT × regressed × discount^depth（负 reward，round3）
      penalty: round3(-REGRESSION_PENALTY_UNIT * face.testsRegressed * Math.pow(this.discount, link.depth)),
      recordedAt,
      regressionBatchId: batchId,
      chainIndex: i,
      chain: chainSummary,
      mode: "multi-hop",
      ...(Object.keys(rc).length > 0 ? { runContext: rc } : {}),
    }));

    // §3.2 批级 clamp：Σ|penalty| ≤ CAP_MULTIPLIER × UNIT × regressedCount；等比缩放保链形（裁决 #3）
    const cap = REGRESSION_BATCH_PENALTY_CAP_MULTIPLIER * REGRESSION_PENALTY_UNIT * face.testsRegressed;
    const total = records.reduce((s, r) => s + Math.abs(r.penalty), 0);
    if (total > cap && total > 0) {
      const ratio = cap / total;
      records = records.map((r) => ({ ...r, penalty: round3(r.penalty * ratio) }));
      this.warn(`[claw-rl] multi-hop penalty clamped by batch cap: scale=${ratio.toFixed(3)} (taskId=${outcome.taskId}, batch=${batchId})`);
    }

    // §5.2 locateFirstDivergence 预检（裁决 #1/#2：仅标记、命名空间图不做适配）
    this.applyFirstDivergence(records, anchor, rc, outcome.taskId);
    return records;
  }

  /** D3 特征探测 seam（protected 供降级矩阵测试注入）；生产路径恒真当且仅当 claw-graph ≥0.12 实装。 */
  protected hasMultiHopApi(): boolean {
    return typeof traceRegressionPropagation === "function";
  }

  /** §5.2 P1-P4 预检协议；全过才调 locateFirstDivergence，root 命中 → firstDivergence: true。 */
  private applyFirstDivergence(records: AttributionRecord[], anchor: string, rc: HostRunContext, taskId: string): void {
    if (!rc.referenceRunId || !this.graph || records.length === 0) return; // D7：缺失 → 跳过精化
    const graph = this.graph;
    // P4：命名空间图探测（store 存在 run: 前缀节点）∧ P2 失败 → 跳过（防"空集同构"静默误判）
    let namespaced = false;
    for (const node of graph.nodes()) {
      if (node.id.startsWith("run:")) { namespaced = true; break; }
    }
    // P2：locateFirstDivergence 只认非命名空间根（实测 graph regression.ts:432）
    if (graph.getNode(`pipeline:${rc.referenceRunId}`) === undefined) {
      this.warn(namespaced
        ? `[claw-rl] first-divergence refinement skipped: namespaced graph, locateFirstDivergence is namespace-unaware (taskId=${taskId})`
        : `[claw-rl] first-divergence refinement skipped: reference run ${rc.referenceRunId} absent (taskId=${taskId})`);
      return;
    }
    // P3：failedRunId 必需（locateFirstDivergence 以 `pipeline:<failedRunId>:` 前缀扫描
    // failed 侧事件——空串会全图误扫，实现期修正：缺失即跳过精化，不调 API）
    if (rc.failedRunId === undefined || graph.getNode(`pipeline:${rc.failedRunId}`) === undefined) {
      this.warn(`[claw-rl] first-divergence refinement skipped: failed run ${rc.failedRunId ?? "<missing>"} absent (taskId=${taskId})`);
      return;
    }
    let report: ReturnType<typeof locateFirstDivergence>;
    try {
      report = locateFirstDivergence(graph, {
        failedRunId: rc.failedRunId,
        failedNodeId: anchor,
        referenceRunId: rc.referenceRunId,
        ...(this.maxDepth !== undefined ? { maxDepth: this.maxDepth } : {}),
      });
    } catch (err) {
      this.warn(`[claw-rl] first-divergence query failed (multi-hop records intact): ${String(err)}`);
      return;
    }
    if (report.root === null) return; // D8：同构（合法结论，不 warn）
    for (const rec of records) {
      if (rec.upstreamNodeId === report.root) rec.firstDivergence = true;
    }
  }

  /**
   * D3-D6 降级路径：单跳逻辑（与 attribute() 同参语义）+ mode/regressionBatchId 标记。
   * attribute() 公共行为不变（设计 §0：v6.6.0 入口冻结）。
   */
  private legacyFallback(
    outcome: TaskOutcome,
    face: NonNullable<TaskOutcome["precisionFace"]>,
    anchor: string,
    recordedAt: number,
    batchId: string,
    rc: HostRunContext
  ): AttributionRecord[] {
    try {
      const records = this.singleHopRecords(outcome, face, anchor, recordedAt);
      return records.map((r, i) => ({
        ...r,
        regressionEventId: `${batchId}-${i}`,
        regressionBatchId: batchId,
        chainIndex: i,
        mode: "legacy-single-hop" as const,
        ...(Object.keys(rc).length > 0 ? { runContext: rc } : {}),
      }));
    } catch (err) {
      this.warn(`[claw-rl] legacy-single-hop fallback failed: ${String(err)}`);
      return [];
    }
  }

  /** 单跳查询（attribute() 与降级路径共用；v6.6.0 逻辑逐字保留）。 */
  private singleHopRecords(
    outcome: TaskOutcome,
    face: NonNullable<TaskOutcome["precisionFace"]>,
    anchor: string,
    recordedAt = Date.now()
  ): AttributionRecord[] {
    const result = queryLineage(this.graph!, { start: anchor, direction: "backward", maxDepth: 1 });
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
