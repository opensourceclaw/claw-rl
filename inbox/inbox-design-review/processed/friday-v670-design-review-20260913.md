# claw-rl v6.7.0 detailed-design — Design Review

**From**: Friday (ArchitectAgent)
**Date**: 2026-09-13
**Verdict**: **APPROVED**（附 5 项裁决，全部采纳设计建议）

## 复核方式

- 通读 `docs/design/v6.7.0-attribution-upgrade-design.md`（294 行）。
- 独立复核关键论断：`claw-graph` `regression.ts:432`（`pipeline:${ref}` 绑死）、`:384/388`（runEventsOf 前缀扫描）——**属实**，P4 预检协议必要。
- §3.1 单跳退化数值一致性（discount^1 = v6.6.0）核对通过。
- §3.3 四条反例论证成立，suspicionScore 不进 reward 维持硬边界。

## 裁决（开放问题 §9）

| # | 裁决 |
|---|------|
| 1 | **采纳**：firstDivergence 本版仅标记，不改惩罚。 |
| 2 | **采纳**：locateFirstDivergence 命名空间适配移交 claw-graph 立项（DivergenceOptions 显式根 id 或 id 解析器注入），非本版。 |
| 3 | **采纳**：clamp 等比缩放保链形，缩放比进 warn。 |
| 4 | **已裁决——0.13.0 已发布**：GH Release v0.13.0（2026-09-12T15:31Z）+ release workflow success（含 publish）。本仓 node_modules 0.11.0 系陈旧，实现开工 bump 依赖至 ^0.13.0 + 重装/锁更新即可。CI 安装即最终实证。 |
| 5 | **采纳**：L4 弱幂等 JSDoc 诚实标注，不做隐式去重。 |

## 结论

设计文档质量高：设计阶段实测推翻计划两处假设（0.13 registry 可得性、多跳 API 版本下限）符合纪律要求；幂等四层设计（L1-L4）与 regressionBatchId 方案正确解决「共享 eventId 被 store 去重吞链」问题。

**下一步**：实现任务投 Jarvis（T1→T3 顺序），开工前置：依赖 ^0.13.0 + lock 更新。
