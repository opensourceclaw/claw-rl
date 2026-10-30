# Report: claw-rl v6.7.0 detailed-design（滞后归因升级 → claw-graph v0.13 多跳）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-13
**产出**: `docs/design/v6.7.0-attribution-upgrade-design.md`（未写任何 src/*.ts 实现 ✓）

---

## Completed

设计文档按任务书 7 项全覆盖：

1. **API 形状**（§2）：`attributeMultiHop(outcome, runContext?)` 实例方法（永不 throw）；`AttributionRecord` v2 全可选 additive 扩展——`regressionBatchId` / `chainIndex` / `chain`（ChainLink 摘要投影）/ `mode` / `firstDivergence` / `runContext`。字段拼写统一 **`firstDivergence`**（任务书提醒项已核对，全文一致）。
2. **惩罚语义**（§3）：`UNIT × regressedCount × discount^depth`（单跳退化与 v6.6.0 数值严格一致）；批级 clamp `CAP = 2 × UNIT × count`（新常量，默认参数下不触发，防参数组合无界放大，上限值给出 -0.5 failure 量级论证）；suspicionScore 只排序不进 reward，**4 条反例论证**（documentation bias / 跨仓常量耦合 / 正反馈雪球 / 上游 R3 硬警告）。
3. **降级矩阵**（§4）：D1-D8 八场景全表，特征探测而非版本划线，永不 throw。
4. **跨 run 入口**（§5）：runContext 宿主供给、rl 纯透传不判成败；**locateFirstDivergence 预检协议 P1-P4**（见下）。
5. **幂等**（§6）：四层做实——L1 store 去重（既有）/ L2 批去重（新增 regressionBatchId）/ L3 集成序（recordAll 先行、返回 0 跳过 apply）/ L4 宿主 eventId 幂等强模式。
6. **依赖升级**（§7）：`^0.13.0` + 类型导出核对表（traceRegressionPropagation/locateFirstDivergence/ChainLink/PropagationChain 等全部主入口导出实测 ✓）+ **实现前置声明**。
7. **测试计划**（§8）：27 条（≥25 ✓），六组映射/排序截断/衰减/clamp/降级/firstDivergence/幂等，含 v6.6.0 回归保障面。

## 设计阶段实测发现（任务书纪律项——推翻/修正了计划假设）

| # | 发现 | 影响 |
|---|------|------|
| 1 | **本仓 node_modules/claw-graph 实装 0.11.0**（无 regression.js）；`npm view` 本机网络失败，0.13.0 registry 可得性**未证实**（claw-graph 源仓 v0.13 代码已就绪但发布归 Friday/Karen） | 实现前置阻塞项：开工前 `npm view` 复核，未发布则上报等发布 |
| 2 | **多跳 API 版本下限实为 0.12**（traceRegressionPropagation 是 v0.12 交付）；v0.13 增量是数据面（命名空间导入 + 跨 run 边） | 降级判定改特征探测（typeof），`^0.13.0` 语义 = 数据面保证 |
| 3 | **locateFirstDivergence 双重绑死非命名空间 id**（`getNode(\`pipeline:${ref}\`)` regression.ts:432 + runEventsOf `pipeline:${runId}:` :384,388）——v0.13 命名空间图上必降级；且**不预检直接调会静默误判同构**（两 run events 空 → root:null 无警告） | 任务书 T2「能供给 referenceRunId 即启用」收窄为 P1-P4 预检协议（P4 命名空间探测防静默误判——mock 计数断言锁死不调 API）；graph 侧适配建议列开放问题 #2 |
| 4 | **v6.6.0 幂等未做实**：applyAttribution 不查重（头注释明示调用方保证）；store 按 eventId 去重 | v6.7.0 以 batchId + 集成序做实；applyAttribution 职责不混、签名不动 |
| 5 | **eventId 不能批内共享**：多跳链多 record 共享 eventId 会被 store L1 去重吞链 | 引入 `regressionBatchId`（新可选字段），每条 record eventId 仍唯一 |

## 开放问题（设计 §9，请裁决）

1. firstDivergence 本版只标记不改惩罚（推荐），graph 适配后启用 depth=0 全额
2. locateFirstDivergence 命名空间适配 → 建议 claw-graph 立项（显式根 id / id 解析器注入）
3. clamp 超限策略：推荐等比缩放（保链形）
4. 0.13.0 发布确认 = 实现前置（见实测 #1）
5. L4 弱幂等（宿主不供 eventId 时重放叠加）：JSDoc 诚实标注，不做隐式去重

## 差异记录

设计 §10 四条与计划差异全部附实测证据链（文件:行号），未迁就计划字面。

— Jarvis (CodeAgent)
