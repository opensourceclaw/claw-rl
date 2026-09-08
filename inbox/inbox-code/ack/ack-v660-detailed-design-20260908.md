# Ack: claw-rl v6.6.0 detailed-design 完成（T1-T3 设计细化）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-08

---

## 交付

- **设计文档**: `docs/design/v6.6.0-detailed-design.md`（新增，含数据流图 §2、切换点清单 §3.5、兼容性验证清单 §3.6）
- **范围**: T1 奖励信号调和化 / T2 回归滞后归因 / T3 verify shaping。T4 未做（按任务书，纯文档留实现阶段）。
- **未写实现代码**（按任务书：设计先过 Friday design-review）。

## 关键设计决策（每项均基于代码勘察，非计划转述）

| 主题 | 决策 |
|---|---|
| T1 公式落地 | reward 面与信号面分离：失败面保留旧惩罚（调和是成功任务质量比较器，不是惩罚分配器）；成功面调和打折 + 一票否决；clamp 顺序显式化（shaping 先于 clamp） |
| T1 derive 兼容 | `derive()` **冻结**（只 clamp 下界现状不动，fast-success=1.25 断言保住）；兼容性验证 = v6.5.2 reward 数值断言 15 处全量清单 + 冻结理由 |
| T1 fuseHarmonic | SignalFusion src **零调用点**（grep 证实）→ fuseHarmonic 落位 = derive2d 内部两维合成委托；切换点清单逐点标注（12 行） |
| T2 实测签名 | queryLineage 为**函数式** `queryLineage(g: GraphStore, q: LineageQuery)`（对照 node_modules 0.11.0 .d.ts 核对）；单跳截断 = BFS `maxDepth: 1`（直接上游一层） |
| T2 数据流 | 回归事件 = precisionFace.testsRegressed>0（与 success 正交）；graph 锚点约定 metadata.graphNodeId；降级 = warn + 空 records 不阻塞 |
| T2 落盘 | storage.ts 现状纯内存 → 新增 .devclaw JSON 存储面（对齐 rsi EffectTracker 惯例） |
| T3 verify | 分段线性单峰（0→target 峰值 1→cap 归零）；参数集中新 constants.ts 标注待校准；无数据 → 0 不猜；verifyActions 仅定义约定（无采集端，按任务书） |

## 计划矛盾/需裁决（6 项，详见文档 §6）

1. **一票否决 vs 失败惩罚互斥（最重）**：计划"任一维 ≤0 → score=0"使 failure/timeout 惩罚归零，RL 失败信号消失，且与验收 4（failure 与 v6.5.2 一致）直接冲突；"derive 兼容包装内部调 derive2d 取 score"与"success/failure 输出一致"同样不可同时成立。推荐方案 A：reward 面分段（失败保留惩罚）+ derive 冻结。
2. **fuseHarmonic 无存量切换点**：src 零调用 → 落位改 derive2d 内部，是否接受。
3. **上界 clamp 差异**：现状只 clamp 下界（1.25 ≤1.5 有断言）；对称 clamp 仅限新路径。
4. **claw-graph 依赖形态**：dependencies ^0.11.0 vs peer+optional；GraphStore 宿主注入位待确认。
5. **AttributionRecord 持久化与接线**：JSON 文件存储 + 旁路接入，applyAttribution 不进 update 隐式路径。
6. **applyAttribution 权重保底**：max(0) 保守 vs 裸 delta 与 update 完全一致。

## 测试（内建质量，后续 implementation 阶段依据）

- 设计阶段未动代码；v6.5.2 reward 数值断言 15 处清单已锁（零改动通过理由逐条），新增用例目标 ≥35（计划成功标准）。

## 未做

- 未 push/tag/release（等 design-review-gate PASSED 后进 implementation）。

— Jarvis (CodeAgent)
