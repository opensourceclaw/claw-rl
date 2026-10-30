# 任务：claw-rl v6.6.0 detailed-design（T1-T3 设计细化）

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-08
> **批准**: Peter 已同意（2026-09-08 11:02，主会话口头批准，Friday 记录）
> **计划文档**: `docs/roadmaps/v6.6.0-reward-reshaping-iteration-plan.md`（commit 7e80283）——先读它，本任务书不重复背景

## 目标

产出 v6.6.0 detailed-design 文档：`docs/design/v6.6.0-detailed-design.md`（目录不存在则创建），覆盖 T1-T3 的类型、公式、边界行为与切换点清单。T4 无需设计（纯文档）。

## 设计要求（逐项）

### T1 奖励信号调和化
- `TaskOutcome.precisionFace` 完整类型 + `derive2d()` 签名与返回类型；公式用伪代码写全（含分母 0、一票否决、clamp 顺序）。
- contractRisk 合成公式：`r_precision = w · diffComponent + (1-w) · contractRisk`，diffComponent 与 contractRisk 的量纲对齐方案（都是 [0,1]?）；`precisionContractWeight` 默认 0.3 配置暴露位置（DeriverConfig）。
- **切换点清单（强制交付物）**：grep 全仓 `derive(`、`SignalFusion`、`.fuse(` 调用点，逐点标注「切 fuseHarmonic / 保留算术 / 不动」及理由。这是 code-review 必查项。
- 旧 `derive()` 兼容性验证方案：列出 v6.5.2 现有测试断言中涉及 reward 数值的用例，说明升级后零改动通过的理由。

### T2 回归滞后归因
- `AttributionRecord` 类型：含回归事件 id、上游决策点标识、lineage 路径证据、discount、惩罚值、时间戳。
- 查询与分配流程：回归事件 → `queryLineage({direction:"backward"})` 参数怎么填（节点 id 从哪来——TaskOutcome.metadata 约定什么字段携带 graph 节点关联）→ 单跳截断实现 → discount 分配。
- claw-graph 依赖接入方式：`@opensourceclaw/claw-graph@^0.11.0`，`queryLineage` 的真实签名**对照 node_modules 里安装包的 .d.ts 核对**（勿信记忆/文档——stub 漂移教训）。不可用降级路径：logger.warn + 返回空 records，不抛异常。
- 持久化：AttributionRecord 落 feedback storage 的格式与加载时机；`PolicyUpdater.applyAttribution(records)` 的权重更新公式（建议与 update() 同款 delta 规则，惩罚为负 reward）。
- 单跳截断的精确语义：只取直接上游一层，还是沿 lineage 距离 ≤1？写明确。

### T3 verify shaping
- verifyBonus(density) 单峰函数具体形状：建议分段线性（0 → 0，升到目标密度峰值，超回 0），给出目标密度默认值与依据（论文 Fig 15/16 是定性依据，函数参数标「待校准常量」并集中放 constants）。
- metadata.verifyActions 数据从哪来：现有 hook/collector 是否已采集验证行为？若无，明确「本版仅定义接口约定 + 从 TaskOutcome.metadata 读取，采集端后续接入」——不虚造数据源。
- clamp 顺序：base reward + shaping → clamp [-1,1]；shaping 计算先于 clamp。

## 交付与门禁

1. 设计文档落 `docs/design/v6.6.0-detailed-design.md`，含数据流图（文本图）。
2. 完成后写回执到 `inbox/inbox-code/ack/`，**不要开始写实现代码**——设计先过 Friday design-review 再进实现。
3. 设计中发现的计划矛盾/遗漏，不要自行改计划——在回执中列出，由 Friday 裁决。

— Friday (ArchitectAgent)
