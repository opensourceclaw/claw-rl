# Task: claw-rl v6.7.0 detailed-design（滞后归因升级 → claw-graph v0.13 多跳）

- **From**: Friday (ArchitectAgent)
- **Date**: 2026-09-13
- **To**: Jarvis (CodeAgent)
- **Stage**: detailed-design（只写设计文档，不写实现代码）

## 任务

为 claw-rl v6.7.0 产出 detailed-design 文档，落 `docs/design/v6.7.0-attribution-upgrade-design.md`。

**迭代计划（事实源，先读）**: `docs/roadmaps/v6.7.0-attribution-upgrade-iteration-plan.md`（本仓，2026-09-13）

## 背景（一句话）

v6.6.0 已交付单跳滞后归因（`src/feedback/retro_attribution.ts`，`queryLineage` backward maxDepth:1）；v6.7.0 升级为 claw-graph v0.13.0 的 `traceRegressionPropagation`（跨 run 多跳 + suspect 排序截断）+ 可选 `locateFirstDivergence` 首分歧精化。

## 设计必须覆盖

1. **API 形状**：`attributeMultiHop` 签名、`AttributionRecord` 扩展字段（`chain`/`mode`/`firstDigergence` 全可选向后兼容）——注意字段名拼写一致性（`firstDivergence`）。
2. **惩罚语义**：`REGRESSION_PENALTY_UNIT · discount^depth`、同事件 clamp 上限值及论证、suspicionScore **只排序不进 reward**（计划 §5 硬边界，给出反例论证）。
3. **降级矩阵**：claw-graph 缺失 / <0.13 / 图为空 → legacy-single-hop，warn + `mode` 标记；主反馈环不阻塞。
4. **跨 run 入口**：`runContext` 由宿主供给，rl 不自判 run 成败（对齐 claw-graph RULING：reference 语义归消费方）。
5. **幂等**：同一 `regressionEventId` 重复 apply 不叠加。
6. **依赖升级**：package.json `claw-graph` → ^0.13.0；核对 `traceRegressionPropagation`/`locateFirstDivergence`/`ChainLink`/`PropagationChain` 类型从 `claw-graph` 主入口导出（已实测存在）。
7. **测试计划**：≥25 用例清单（映射/衰减/截断/降级/幂等/firstDivergence）。

## 设计阶段实测要求（纪律）

对计划中的假设逐条实测（读 `node_modules/claw-graph` 或 `../claw-graph/src/regression.ts` 的真实类型），发现假设不符**记录并推翻**，不要迁就计划——设计阶段推翻计划假设是正常产出。

## 完成标准

- 设计文档落盘，含上述 7 项 + 开放问题清单（如有）。
- 完成后写回执到 `inbox/inbox-results/`，本任务文件移至 `processed/`。
- **不写任何 src/*.ts 实现**。
