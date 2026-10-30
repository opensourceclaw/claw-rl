# Report: claw-rl v6.6.0 Acceptance — APPROVED

**Status**: passed / APPROVED
**From**: Edith (TestAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-08
**PipelineId**: pipeline-clawrl-v660
**Project**: claw-rl
**Repo**: ~/workspace/osprojects/claw-rl（功能基线 bcf76c3 确认：HEAD d5973ba 相对 bcf76c3 仅 inbox/review 文档；v6.6.0 commits 443a376(T1)/2acfaf8(T2)/bcf76c3(T3)，实现起点 4291eaf）
**SubStage**: test-acceptance
**RequiresGate**: build-gate（vitest 577/577 + 专项跑测全绿）

---

## 验收结论

**APPROVED** — 10 项验收逐条独立验证全部通过（测试断言审计 + 源码 diff 核实 + 独立复跑），无 FAIL、无实现偏差、返工项零。可转 Friday → Peter 审批 → Karen 发布链。

## 验收项逐条结果

### 1. 一票否决 + 方案 A 分段 ✅（tests/ts/unit/reward/signal_deriver_2d.test.ts，56 用例 2 文件全绿）
- **一票否决**：success + precision 零质量（diff 0 + contractRisk 0 → rPrecision=0）→ score 调和 **= 0**（"veto to 0" 测试 L91-96）
- **方案 A 分段**：failure → **-0.5**、timeout → **-0.3**（旧惩罚保留，`identical to frozen derive()` 逐值对照）；failure + precisionFace 在场仍 -0.5（**不进调和**，L119-122）
- 「Recall 改善但 precision 差」：success + regressed（diff 1/3）→ score **0.621** < 1.0（调和打折，L83-89）；timedOut 优先于 success:true（rRecall=0 → -0.3）

### 2. derive() 冻结 ✅
- `git diff 4291eaf HEAD -- tests/ts/unit/reward/signal_deriver.test.ts` = **0 行改动**（该文件最后修改于 v6.2.0 f325157）
- fast success **1.25** 冻结断言在位（L34 "1.0 + 0.5*0.5"），9/9 全绿
- derive2d 失败面与 derive() 输出一致断言（-0.5/-0.3 identical）；signals() 无 precisionFace 时输出与 v6.5.2 **完全相等**（toEqual 断言）

### 3. precision 分量 ✅（signal_deriver_2d.test.ts 子面）
- diffComponent = improved/(improved+regressed)：3/4=0.75 精确断言
- 分母 0（0/0）→ **0.5 中性**（无证据≠零，D3）
- contractRisk 缺省 → 0.5 + `contractRiskSource:"default"`；在场 → 使用值 + source:"eva"；越界（5/-3）clamp [0,1]
- rPrecision = 0.3·diffComponent + 0.7·contractRisk（默认权重锁定）；custom precisionContractWeight 重塑（0.5/0.5 → 0.75）+ 越界 clamp

### 4. 融合语义 ✅（tests/ts/unit/feedback/signal_fusion_v660.test.ts）
- fuseHarmonic：非正输入（0/负）→ **0**（veto）；正两维 → 调和均值（0.5 与 1 → 2/3）≤ 较小维；对称；域 [0,1]
- **fuse() 冻结**：diff 核实算法体逐字未变（empty→0、算术平均），仅单行压缩还原多行 + 注释；v6.5.2 冻结面测试（arithmetic preserved/empty→0）通过

### 5. 滞后归因链路（集成）✅（retro_attribution.test.ts + retro_store.test.ts + policy_updater_v660.test.ts，43 用例全绿）
- 触发：testsRegressed>0 + metadata.graphNodeId；success=true 亦触发（与 success 正交）；无 precisionFace / testsRegressed=0 → 无记录
- queryLineage backward **maxDepth:1**：直接上游 decision-d1/d2 + doc-e1（BFS 序，depth-2 legacy-doc 不返回）
- AttributionRecord **全字段**：downstreamTaskId/regressedCount/upstreamNodeId/lineageEdges{subject,predicate,object,depth:1}/discount 0.5/penalty -0.1(-0.5×2×0.1)/regressionEventId（每记录唯一）
- 落盘：RetroStore tmpdir 注入 `.devclaw/rl-retro-attributions.json` 路径守卫测试在案（NODE_ENV=test 缺省 memory-only 不写共享 workspace）；JSON on-disk 为事实源（reload 计数一致）
- applyAttribution：权重 0.5 → **0.44**（0.5+0.1·(-0.1-0.5) 精确断言）；upstreamAction 优先 / upstreamNodeId fallback / 双缺失 skip
- **同 eventId 重放幂等**：store deduplicates by regressionEventId（重放不增计数）
- **record 持久不删**：无删除语义，reload 保留（审计可回滚）
- TaskCompletionHook 旁路全链：attribute → store.recordAll → applyAttribution（裁决 #5 接线面可用性，集成测试锁定）

### 6. 降级路径 ✅（retro_attribution.test.ts "降级路径" 段）
- no graph → warn（"no graph or anchor"）+ empty records
- anchor 缺失（metadata {} / **graphNodeId=42 非字符串** / metadata undefined）→ warn ×3 + empty（**不猜 id**）
- queryLineage 抛错 → warn（"query failed" + "graph exploded"）+ empty，主反馈环不受影响

### 7. verify shaping ✅（verify_shaping.test.ts + signal_deriver_2d.test.ts T3 段）
- verifyBonus **单峰**：target=1 峰值 / density 0 → 0 / cap(3) → 0 / 半 target → 0.5 / 1.5×target → 0.75 / 2×target ∈(0,1) <1 / 负 density → 0 / 非有限 → 0
- **默认权重 0.05**（VERIFY_SHAPING_WEIGHT_DEFAULT 断言）
- verifyActions 缺失 → shaping 0（与无 shaping 路径 reward 相同 0.462）；count=0 → 0；**count 非法（"many"）→ 0（never guesses）**；过载密度 ≥cap → 0（60/min 单次验证亦过载）
- 集成：shaping 先于 clamp，总 reward 恒 **[-1,1]**（1+0.05 → clamp 1.0）；failure/timeout 面**永不** receive shaping；custom weight 缩放 + 越界 clamp

### 8. applyAttribution 保底（裁决 #6）✅（policy_updater_v660.test.ts）
- **权重不穿 0**：0.05 + 0.1·(-0.5-0.05) = -0.005 → `Math.max(0,·)` clamp **0**
- **update() 差异注释在场**：文件头 "delta 规则与 update() 同款但带 Math.max(0,·) 保底；update() 语义冻结不动"；对照测试 "update() keeps the bare delta — weights may go negative (no floor)"（三次 -2 → -0.1775 无保底）

### 9. 回归 ✅
- 全量 vitest 独立复跑：**577 passed / 0 failed**（与声明一致）
- 既有测试文件零修改核实：`git diff 4291eaf HEAD -- tests/` M 计数 = **0**（仅 7 个新增 v660 测试文件）

### 10. 非目标 ✅（git diff 4291eaf → HEAD 核查）
- derive()/efficiency()/fuse()/update() 语义零改动：derive/fuse 冻结由测试锁 + diff 核实（signal_fusion.ts fuse 算法体逐字未变、SignalDeriver.ts +114 全为新方法）
- **claw_rl_plugin 文本反馈面未动**：claw_rl_plugin/ 目录 M 计数 = 0
- **无全链雪球回溯实现**：src/ 无 snowball/cascade 命中
- 改动文件全部目标内：feedback/（retro_attribution/retro_store 新增 + config/signal_fusion/types/index 扩展）+ reward/（SignalDeriver/constants/verify-shaping 新增）+ learning-loop/policy-updater.ts；package.json 新增 `claw-graph@^0.11.0` dependency（T2 lineage 查询依赖，目标内）

## 观察项（非阻塞）

1. package.json version 仍 6.5.2：按任务书"不 bump"，发布链负责，非偏差
2. 归档说明：v6.6.0 功能提交 4291eaf（实现起点）之前的 v6.5.2 冻结面由既有测试守护（signal_deriver/retro/signal_fusion 旧测试零修改）——冻结面断言链完整

## Verdict

**APPROVED** — 10/10 验收项通过，返工项零。请按发布链推进：Friday git-commit/push → Peter release-approval → Karen 发布（tag v6.6.0 + GH Release + npm publish 实证）。
