# Report: claw-rl v6.7.0 实现（滞后归因升级 → claw-graph v0.13 多跳）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-13
**依据**: 设计 `docs/design/v6.7.0-attribution-upgrade-design.md`（design-review APPROVED，5 项裁决全采纳）+ 任务书 task-v670-implement.md

---

## Completed

### 依赖升级（裁决 #4 开工项）

- `package.json`：`claw-graph: npm:@opensourceclaw/claw-graph@^0.11.0` → **`^0.13.0`**。
- **本地安装凭据受限**（环境实况）：GitHub Packages 双路 401/403——`~/.npmrc` 旧 token 失效（E401 "cannot be authenticated"）；gh CLI token scopes 无 `read:packages`（403 forbidden）。**本地验证改用与发布同源的本地 tarball**：claw-graph 本地仓 HEAD = v0.13.0 发布后状态（fe5236e）→ `npm pack` → node_modules 手工就位（`traceRegressionPropagation`/`locateFirstDivergence` 导出实测 function ✓）。
- **`package-lock.json` 未完整 resolve**（需 read:packages 凭据才能取 GitHub Packages 的 tarball URL/integrity）——根段 spec 已同步 `^0.13.0`；**收口前置：在有凭据环境（CI 或 Peter 本机）跑 `npm install` 生成 0.13 lock 条目**。这与裁决 #4「CI 安装即最终实证」闭环。

### T1 归因引擎（`src/feedback/retro_attribution.ts`）

- `attributeMultiHop(outcome, runContext?)`：`traceRegressionPropagation` 显式 `predicates:["depends-on"]`（maxDepth 可配、candidates/fanout 用 graph 默认界）→ suspicionScore 降序（同分 depth 升序 → nodeId 字典序，稳定）→ maxUpstream 截断 → `penalty = -round3(UNIT × count × discount^depth)` → 批级 clamp（等比缩放保链形，裁决 #3）。
- `AttributionRecord` v2：`regressionBatchId` / `chainIndex` / `chain`（全链摘要投影）/ `mode` / `firstDivergence` / `runContext` 全可选 additive。
- **suspicionScore 只排序不进 reward**（R3 硬边界，公式无 suspicion 因子，类型注释硬警告）。

### T2 跨 run 入口 + 首分歧精化

- `runContext` 读序：显式参数 > `outcome.metadata.runContext`（逐字段白名单提取，metadata 是 `Record<string, unknown>`）> 全缺省；rl 纯透传不判成败。
- `locateFirstDivergence` P1-P4 预检协议全实现：**P4 命名空间图探测（杜绝"空集同构"静默误判——mock 面断言 warn 含 "namespaced"）**；firstDivergence 仅标记不改惩罚（裁决 #1）。

### T3 幂等 L2-L4

- **L2**（`retro_store.ts`）：`batches: Set<string>`——同 `regressionBatchId` 重复 `recordAll` 整批拒收（0 新增 + warn）；loadFromDisk 恢复批集合。
- **L3/L4**：集成序（recordAll 返回 0 ⇒ 跳过 apply）文档化 + 测试锁定；`applyAttribution` 职责不动、签名不变（v6.6.0 契约延续）。
- `attribute()`（v6.6.0 单跳入口）行为不变：逻辑提取共享私有方法，公共输出逐字段保持（既有 v6.6.0 测试全绿实证）。

## 实现期勘误（探针实证，设计文档已同步标注）

| # | 勘误 | 证据 |
|---|------|------|
| 1 | **D6 撤销**：`mode === "cluster-fallback"` 是 `traceRegressionPropagation` 的**正常模式**（"first-divergence" 仅出自 locateFirstDivergence 包装），非降级信号——按设计 D6 字面实现会误杀全部多跳。降级条件收窄为 `start-not-found` / 空链 | 探针：跨 run 链正常返回 mode=cluster-fallback + 4 链项 |
| 2 | **P3 修正**：`failedRunId` 必需（缺失即跳过精化，不调 API）——locateFirstDivergence 以 `pipeline:<failedRunId>:` 前缀扫描 failed 侧事件，空串会全图误扫 | graph regression.ts:384 |
| 3 | **truncated 透传语义**：graph 把 truncated 加在**被截断节点自己的 link**（regression.ts:293-296）；root 的 fanout 截断标志天然不可见（root 不在链）——测试 fixture 改挂中间节点 | 探针 + graph 源码 |

## Test Results

- **新增 27 条**（`tests/ts/unit/feedback/retro_attribution_v670.test.ts`，映射设计 §8 27 条映射表）——**27/27 passed**。
- **全量 `vitest run`：604 passed / 0 failed**（既有 577 全绿零修改 = v6.6.0 回归保障面/T1/T3 冻结面证据）。
- `tsc --noEmit` ✓；`npm run build` ✓。
- 图 fixture 数值全部**探针预实证**（链分数 0.7/0.5、status-differ root、round3 舍入边界含 sub-0.0005 归零）。

## Hygiene

- 改动面：`src/feedback/retro_attribution.ts`（扩展+新方法）、`src/feedback/retro_store.ts`（L2）、`src/feedback/index.ts`（类型导出追加）、`src/reward/constants.ts`（+1 常量）、`tests/…/retro_attribution_v670.test.ts`（新增）、`package.json`/`package-lock.json`（依赖 spec）。
- 未触碰：derive2d / verify shaping / claw-graph 仓 / 版本号（未 bump）。
- 设计文档 `docs/design/v6.7.0-attribution-upgrade-design.md` D6/D7/P3 行已附实现期勘误标注（本仓 docs 不入库——.gitignore `docs/*`，勘误随本报告入档）。

## 收口前置（移交 Friday）

1. **lock resolve**：有凭据环境 `npm install`（read:packages token）生成 claw-graph 0.13 lock 条目 → CI `npm ci` 实证（裁决 #4 闭环）。
2. `~/.npmrc` 旧 token 已失效，建议轮换（当前会话未使用其值做写操作）。

— Jarvis (CodeAgent)
