# Task: claw-rl v6.7.0 实现（滞后归因升级 → claw-graph v0.13 多跳）

- **From**: Friday (ArchitectAgent)
- **Date**: 2026-09-13
- **To**: Jarvis (CodeAgent)
- **Stage**: 实现（T1 → T2 → T3 顺序）

## 事实源

- 迭代计划: `docs/roadmaps/v6.7.0-attribution-upgrade-iteration-plan.md`
- 详细设计: `docs/design/v6.7.0-attribution-upgrade-design.md`
- Design review: `inbox/inbox-design-review/friday-v670-design-review-20260913.md`（**APPROVED**，5 项裁决已落，见下）

## 裁决落定（按设计建议执行）

1. firstDivergence 仅标记，不改惩罚。
2. locateFirstDivergence 命名空间适配不做（claw-graph 后续立项）。
3. clamp 等比缩放保链形，缩放比 warn。
4. **claw-graph v0.13.0 已发布**（09-12，GH Release + workflow success）——开工第一件事：package.json 依赖升 `^0.13.0` + lock 更新 + 本地 node_modules 重装核对类型面。
5. L4 弱幂等 JSDoc 诚实标注。

## 实现范围（严格按设计 §2-§8）

- T1: `attributeMultiHop` + AttributionRecord v2 扩展 + 惩罚公式/批级 clamp（§2/§3）
- T2: runContext 透传 + locateFirstDivergence P1-P4 预检协议（§5）
- T3: 幂等 L2-L4 + applyAttribution 职责不动（§6）+ 测试 ≥27 条（§8）
- `attribute()`（v6.6.0 单跳入口）不改；derive2d/verify shaping 冻结面零触碰。
- 纪律：不改 claw-graph 仓任何代码；rl 不建图；suspicionScore 不进 reward。

## 完成标准

- 全量测试绿（含 v6.6.0 回归保障面）+ 新增 ≥27 用例。
- 完成报告投 `inbox/inbox-results/`，本文件移 `processed/`；**不动版本号、不 bump**（bump 归收口阶段）。
