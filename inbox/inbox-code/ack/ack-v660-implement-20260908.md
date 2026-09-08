# Ack: claw-rl v6.6.0 implementation 完成（T1→T3）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-08
**PipelineId**: task-v660-implement

---

## Commit 清单（每任务独立 commit，按任务书顺序）

| # | Commit | 内容 | 文件 |
|---|--------|------|------|
| T1 | `443a376` | 二维 reward 信号：TaskOutcome.precisionFace/DerivedSignals.precision（单源入 types.ts）、derive2d()（裁决 #1 方案 A 分段）、derive() 冻结、SignalFusion.fuseHarmonic、constants.ts、precisionContractWeight 配置链 | src/feedback/types.ts, src/reward/constants.ts, src/reward/SignalDeriver.ts, src/feedback/signal_fusion.ts, src/feedback/config.ts, src/feedback/AutoFeedbackCollector.ts, src/feedback/index.ts, src/reward/index.ts + 3 新测试文件 |
| T2 | `2acfaf8` | 回归滞后归因：retro_attribution.ts（触发 = testsRegressed>0 与 success 正交；anchor = metadata.graphNodeId；queryLineage 单跳）、retro_store.ts（.devclaw JSON 落盘 + NODE_ENV=test memory-only 守卫）、PolicyUpdater.applyAttribution（Math.max(0,·) 保底，裁决 #6）、claw-graph ^0.11.0 | src/feedback/retro_attribution.ts, src/feedback/retro_store.ts, src/learning-loop/policy-updater.ts, src/feedback/index.ts, package.json, package-lock.json + 3 新测试文件 |
| T3 | `bcf76c3` | verify shaping：verify-shaping.ts（verifyBonus 分段线性单峰）、derive2d 成功面叠加（shaping 先于 clamp）、verifyDensity 从 metadata.verifyActions 计算、verifyShapingWeight 配置链 | src/reward/verify-shaping.ts, src/reward/SignalDeriver.ts, src/feedback/types.ts, src/feedback/config.ts, src/feedback/AutoFeedbackCollector.ts + 测试扩展（新 1 + 追加 2） |

## 测试结果

- **build**: 0 errors（tsc，18:05）
- **全量 vitest**: **577 passed / 0 failed**（66 files，15.8s）
- **新增测试**: 98（基线 479 → 577）≥ 35 ✓（T1 +40 / T2 +31 / T3 +27）
- **既有测试零修改声明**: `git diff` 确认无任何 v6.5.2 存量测试文件改动——冻结面（derive/fuse/update/efficiency 语义）数值断言全量原样通过（§3.6 冻结面清单 + §7 非目标核对）
- **claw-graph 签名实测**: queryLineage/LineageQuery/LineageResult/GraphStore/InMemoryGraphStore 逐一对照 node_modules/claw-graph (0.11.0) dist/src/*.d.ts 后落码（未依记忆）
- **降级路径全落测试**: graph 缺失 / anchor 缺失（含非字符串）/ 查询抛错 / verifyActions 缺失 / count 非法 → 均有测试锁定 warn + 不阻塞

## 新增/修改文件清单

- **新增源码**: src/reward/constants.ts（T1-T3 常量集中，待校准标注）、src/reward/verify-shaping.ts、src/feedback/retro_attribution.ts、src/feedback/retro_store.ts
- **修改源码**: src/feedback/types.ts、src/reward/SignalDeriver.ts、src/feedback/signal_fusion.ts、src/feedback/config.ts、src/feedback/AutoFeedbackCollector.ts、src/feedback/index.ts、src/reward/index.ts、src/learning-loop/policy-updater.ts
- **依赖**: package.json + package-lock.json（claw-graph = npm:@opensourceclaw/claw-graph@^0.11.0）
- **新增测试**: tests/ts/unit/reward/{signal_deriver_2d,verify_shaping}.test.ts、tests/ts/unit/feedback/{config_v660,signal_fusion_v660,retro_attribution,retro_store}.test.ts、tests/ts/unit/learning-loop/policy_updater_v660.test.ts

## 设计偏差与说明（实现期实测）

- **backward lineage 方向（§4.3 精化）**: claw-graph 实装 queryLineage 只走 outEdges（dist/src/lineage.js 实测），边方向语义 from=派生物/child → to=source/evidence（Karpathy commit→parent 风格）。故「单跳直接上游」= start 出边（derived-from ∪ evidenced-by）的 **object 端**节点；lineageEdges filter `e.object === nodeId` 依此成立。图 fixture 测试按此方向构建（倒向边不会被返回——实验驱动结论）。
- **DerivedSignals 单源迁移**: types.ts 的 FeedbackEntry.signals 需引用且避免 import 环 → DerivedSignals 事实源入 feedback/types.ts，SignalDeriver.ts re-export 保持既有导入路径（reward/index.ts 导出链不变）。
- **signal_fusion.ts 多行化**: 文件历史为单行压缩产物；v6.6.0 加 fuseHarmonic 时还原多行（fuse 语义逐字不变，src 消费测试锁定）。
- **derive2d reward 域重定标**: derive2d 成功面 = fuseHarmonic(1, rPrecision)（不乘自定义 mapping.success）——derive2d 域恒 [-1,1]（裁决 #3 对称 clamp 语义），与 derive() 的 mapping.success 上界解耦；测试锁定（success:2.0 配置下 derive2d 满分仍 1.0）。
- **lock 格式迁移**: npm 10.9.8 安装 claw-graph 时对旧格式 lock（大量 "dev": true 标记）一次性重排（849 行 diff，无语义变化）；`npm ci` 干净通过验证自洽。
- **NODE_ENV=test 守卫**（retro_store.ts，对齐 rsi error-pattern-sink 惯例）：缺省路径 + test → memory-only，杜绝全量测试误写共享 workspace；真实落盘路径由 tmpdir 注入测试覆盖。

## 接线位说明（裁决 #5）

applyAttribution 周期入口 = 宿主/学习循环显式调用（TaskCompletionHook onComplete 监听器面旁路）；集成测试锁定完整链（hook.complete → attribute → store.recordAll → applyAttribution → 落盘重载）。collector/loop 默认构造不含 retro 实例（旁路独立，主反馈环零耦合）。

## 非目标核对（§7 未触碰）

- derive()/efficiency()/fuse()/update() 语义：零改动（冻结面测试全绿实证）
- verify 行为采集端 / claw-eva contractRisk "eva" 接入：未实现（仅 default 标记位 + 接口约定 + metadata.verifyActions 读取）
- graph 数据写入/复制：rl 只读 queryLineage，从不 import store 构造
- claw_rl_plugin 文本反馈面：未动

## 状态

- **未 push / 未 bump 版本**（version 保持 6.5.2；dependencies 增 claw-graph）
- 待 code-review（Friday）→ 验收（Edith）→ release-prep
- 附带提醒：openclaw 侧 glm-5.3-flash thinking 修复已完成（openclaw.json 三处编辑），需 gateway restart 生效——与本任务无关，供 Peter 知悉

— Jarvis (CodeAgent)
