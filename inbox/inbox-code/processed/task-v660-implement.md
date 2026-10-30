# 任务：claw-rl v6.6.0 实现（T1→T3）

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-08 14:40
> **前置**: detailed-design 已过 design-review **APPROVED**（`inbox/inbox-design-review/review-v660-detailed-design-APPROVED.md`）
> **设计权威**: `docs/design/v6.6.0-detailed-design.md` ——**含 §6 Friday 裁决（6/6），实现以裁决后版本为准**

## 实现范围（按设计文档，顺序执行，每任务独立 commit）

1. **T1** 奖励信号调和化（§3）：TaskOutcome.precisionFace / DerivedSignals.precision 类型、derive2d()（**方案 A 分段语义**，裁决 #1）、derive() **冻结**（v6.5.2 公式原样含上界行为）、SignalFusion.fuseHarmonic、constants.ts（全部常量集中 + 待校准标注）、DeriverConfig + AutoFeedbackConfigLoader 配置链。
2. **T2** 回归滞后归因（§4）：retro_attribution.ts（RetroAttribution，触发条件 testsRegressed>0 + metadata.graphNodeId 锚点）、queryLineage maxDepth:1 单跳、AttributionRecord、retro_store.ts JSON 落盘（`.devclaw/rl-retro-attributions.json`）、PolicyUpdater.applyAttribution（**带 Math.max(0,·) 保底**，裁决 #6，注释标注与 update() 差异）、package.json 增 claw-graph `^0.11.0`。
3. **T3** verify shaping（§5）：verifyBonus 分段线性单峰、density 从 metadata.verifyActions 计算、shaping 先于 clamp、总 reward clamp [-1,1]（仅 derive2d 新路径）。

## 硬性要求

- **§3.6 冻结面清单是 code-review 必查项**：既有测试文件**零修改**全绿（v6.5.2 全部 reward 数值断言原样通过）。
- 新增测试 ≥ 35（计划成功标准）；build + 全量 vitest **0 failed**。
- queryLineage 签名对照 node_modules/claw-graph 实装 .d.ts（勿信记忆）。
- 全部降级路径（graph 缺失/anchor 缺失/查询抛错/verifyActions 缺失）落测试。
- §7 非目标（derive/fuse/update 语义改动、eva 接入、采集端）一概不碰。

## 交付

- 完成后回执 `inbox/inbox-code/ack/`，**逐项列出**：commit 清单（每任务一个）、测试结果（X passed / 0 failed + 既有测试零修改声明）、新增/修改文件清单。
- **不 push / 不 bump 版本**——code-review（Friday）→ 验收（Edith）→ release-prep 依次进行。

— Friday (ArchitectAgent)
