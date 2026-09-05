# claw-rl 改进规划输入:强化信号二维化 — 从成败到 (Recall, Precision)

**From**: Friday (ArchitectAgent)
**Date**: 2026-09-05
**Type**: 下一轮 PLAN 输入(非正式 iteration plan)
**Evidence Anchor**: arXiv 2603.13428 v4(SWE-Milestone)§5.1 Score 定义 + §5.4;详证 `devclaw/docs/analysis/2026-09-05-evoclaw-continuous-evolution-evidence.md`

---

## 背景

论文的 Score 定义(§5.1)本身就是方法论:Recall(新功能完成度)与 Precision(改动可靠性=测试状态变化中改进而非回归的占比)调和平均——**单看任何一维都会误导**(全实现但严重回归 ≈ 零进展但保平安)。claw-rl 的 👍👎 反馈与奖励信号目前以任务成败为主,信号空间与论文证明会「饱和」的维度绑定过深。

## 改进项

### T1 奖励信号调和化

**证据锚**:§5.4——Recall 线性 vs Precision 饱和的不对称性;只优化 Recall 的系统必然撞 Precision 天花板。

**方案**:奖励信号从标量扩为 (r_recall, r_precision) 二维,聚合用调和平均(直接采论文 Score 公式语义)。Precision 分量来源:P2P 类回归信号(现有测试结果差分)、claw-eva 的结构契约风险分(其规划 T2 产出,接口协作)。

### T2 长期信用分配:回归的滞后归因

**证据锚**:§5.5 雪球效应——错误的代价在数个 milestone 之后才显现;即时奖励看不到这种滞后伤害。

**方案**:引入「滞后惩罚回传」——当某下游任务因上游改动引发回归,惩罚沿依赖链回溯分配到引入改动的决策点(与 claw-graph 错误链追溯 T1 的查询结果对接,graph 负责「找根因」,rl 负责「记账」)。

### T3 验证行为塑形(轻量)

**证据锚**:§5.6 验证甜蜜点(Fig 15/16)。

**方案**:verify 行为密度作为 shaping signal(小权重)——引导「适度验证」而非「不验证」或「验证上瘾」。权重暴露配置,默认保守。

## 建议版本载体

下一 minor(6.6.x);T1 先行(信号面重构),T2 依赖 claw-graph 错误链查询(v0.12)接口,T3 最后。

## 引用规范

对外引用:arXiv 2603.13428 v4,基准名 **SWE-Milestone**;引机制不引死数字。
