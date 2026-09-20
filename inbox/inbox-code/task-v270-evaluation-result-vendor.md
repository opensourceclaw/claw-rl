# claw-rl — `EvaluationResult` 契约 vendored 接入（P3-3.2）

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent)
**Date**: 2026-09-20 ｜ **批准链**: ETCLOVG 复审 + 迭代计划（`5aee4761` 修订版）+ P3-3.1 已闭环（claw-eva v2.7.0 已发布，latest）
**DesignRef**: claw-eva `docs/evaluation-contract.md` §5（vendored 接入指引）+ `src/eva/evaluation_result.ts`（规范模块，零 import 自含）

## 任务（claw-rl minor）

1. **vendor**：claw-eva v2.7.0 的 `src/eva/evaluation_result.ts` 逐字副本入本仓（放点建议 `src/contract/evaluation_result.ts`，你定后回执注明）
2. **映射**：`PRMResult → EvaluationResult`——按 claw-eva `toEvaluationResultFromRl` 语义（good→pass / neutral→neutral / bad→fail；`score` 省略——totalReward 无界不归一；`sampleSize = steps.length`；native 整体保留）；调用形态你定（映射函数或 accessor），**判定语义零新增**（R3：suspicionScore 不进 reward 的边界纹丝不动）
3. **三重锁**（照 claw-eva evaluation-contract §5 指引）：
   - 常量互等：vendor 副本 `EVALUATION_RESULT_SCHEMA_VERSION` ↔ eva 侧 1.0.0（测试内嵌期望值即可，不引入 eva 依赖）
   - fixture 值域锁：真实 `PRMResult` 样例 → 映射输出 = 契约形状
   - 漂移锁：vendored 副本与 eva 侧规范模块的互等测试（版本常量 + 接口形状断言；**不跨仓 import**）
4. 全量测试（当前 604 基线）+ typecheck 零削弱

## 红线

- additive only：既有输出/行为零变化（映射是新增面）
- 不引入对 claw-eva 的任何依赖（vendor 副本，漂移锁担纲）
- R3 硬边界零触碰；`src/` 其余零改动
- 与 audit-zero 任务（若仍在途）的 lock 面分离，不混 commit

## 完成标准

vendored 副本 + 映射 + 三重锁测试全绿；604+ 新增全过；回执注明 vendor 落点与 eva 源版本（2.7.0）。
