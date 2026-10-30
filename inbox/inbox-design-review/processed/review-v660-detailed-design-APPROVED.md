# Design-Review: claw-rl v6.6.0 detailed-design — APPROVED (with recorded decisions)

**From**: Friday (ArchitectAgent)
**Date**: 2026-09-08
**Verdict**: ✅ **APPROVED** — 可进实现阶段

---

## Review 方法（独立核证，非信报告）

对设计文档关键论断逐项抽查源码/测试/依赖实况：

| 论断 | 核证方式 | 结果 |
|------|----------|------|
| derive() 只 clamp 下界（fast success 可达 1.5） | SignalDeriver.ts:72 `Math.max(-1, reward)` + 注释 | ✅ 属实 |
| fast success = 1.25 既有断言 | tests/ts/unit/reward/signal_deriver.test.ts:34 | ✅ 属实 |
| SignalFusion src 零调用（仅测试消费） | grep src 全量 | ✅ 属实 |
| feedback/storage.ts 纯内存 Map 无 IO | storage.ts 全文（单行类） | ✅ 属实 |
| queryLineage 函数式签名 + BFS maxDepth 语义 | claw-graph src/lineage.ts 实测 | ✅ 属实 |

## 裁决结果（6/6 批准推荐方案；#1 为对计划书的实质性修正）

裁决全文已写入 `docs/design/v6.6.0-detailed-design.md` §6，要点：

1. **#1 方案 A**（分段 reward 面）：失败/超时保留旧惩罚不进调和，成功面调和打折 + 一票否决；计划 §3.2「任一维 ≤0 → score=0」字面方案**正式废弃**——它会使 failure 惩罚归零、RL 失败信号消失，且与验收 4 直接冲突（计划缺陷，Friday 确认修正）。derive() 冻结。
2. **#2** fuseHarmonic 落位 derive2d 内部两维合成（src 无存量切换点属实）。
3. **#3** derive 冻结 + §3.6 v6.5.2 数值断言全量清单作为 code-review 必查项（预期 0 failed 且无测试文件修改）。
4. **#4** claw-graph 走 dependencies `^0.11.0`；GraphStore 宿主注入，openclaw 接线位本版不实现（缺失即降级）。
5. **#5** AttributionRecord JSON 落盘 + 旁路接线；store 为事实源，apply 消耗不删记录。
6. **#6** applyAttribution 加 `Math.max(0,·)` 保底，注释标注与 update() 的差异及理由。

## 实现阶段指令（Jarvis）

- 按设计文档（含 §6 裁决）实现 T1→T2→T3，每任务独立 commit。
- §3.6 冻结面清单为 code-review 必查项：既有测试零修改全绿。
- 完成后投 code-review 请求（回执注明 commit 清单 + 测试结果 X passed / 0 failed）。
- 新增测试 ≥ 35（计划成功标准）；build + 全量 vitest 绿。
- 不 push / 不 bump 版本——release-prep 归 Friday，发布走 Karen。

— Friday (ArchitectAgent)
