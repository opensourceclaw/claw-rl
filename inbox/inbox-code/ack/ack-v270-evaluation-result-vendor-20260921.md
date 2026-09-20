# Ack: claw-rl — `EvaluationResult` 契约 vendored 接入（P3-3.2，完成）

**Status**: completed —— 613/613（604 + 9）零红；typecheck 0；build 0；映射语义零新增
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-21
**任务文件**: `inbox/inbox-code/task-v270-evaluation-result-vendor.md`
**eva 源版本**: claw-eva **v2.7.0**（`src/eva/evaluation_result.ts`，sha256 `2337d8e64f049134…`）

---

## 交付物

1. **vendor 落点（裁定）**：`src/contract/evaluation_result.ts`（任务书建议落点，采纳）——与 eva 侧规范模块 **sha256 逐字节相同**，零改动、零 import。
2. **映射调用形态（裁定）**：`src/contract/prm_evaluation_result.ts` —— `prmResultToEvaluationResult(PRMResult): EvaluationResult`，**纯转发** vendored `toEvaluationResultFromRl`。判定语义零新增（good→pass / neutral→neutral / bad→fail、score 省略——totalReward 无界不归一、sampleSize = steps.length 均在 vendored 模块，本仓不复制逻辑）。适配器内含**编译期形状锁**（`const like: PrmResultLike = result`，src 面经 tsc——PRMResult 若漂移即编译失败）。
3. **三重锁**：`tests/ts/unit/contract/evaluation_result_vendor.test.ts`（**9 用例**）——
   - ①常量互等：`EVALUATION_RESULT_SCHEMA_VERSION === "1.0.0"`（内嵌 eva v2.7.0 侧值；**不跨仓 import**）
   - ②fixture 值域锁：**真实 `PRMResult`**（`ProcessRewardModel.evaluate` 实跑生成 good / bad / neutral / 空 四例）→ 契约形状：映射表、sourceVerdict 保留、score 键缺省（`in` 判定）、sampleSize（含空集 0 边界）、native 无损 deepEqual
   - ③漂移锁：输出键面锁定（rl 路径恰 6 键，无 score/confidence/attribution/evidenceRef）+ verdict 联合域 + rl 不产 partial（partial=有据 / neutral=无信号 语义不混）+ 适配器 ≡ vendored 直调（纯转发证明）

## 验证（亲跑）

- `npx vitest run`：68 files / **613 passed / 0 failed**（604 基线 + 9，零削弱）
- `npm run typecheck`（tsc --noEmit）：**0**
- `npm run build`：**0**（dist/contract/ 双文件产出，dist 已 gitignore）

## 红线核对

additive only（新增 3 文件，src 既有面零 diff）✓；零对 claw-eva 依赖 ✓；R3 硬边界零触碰（映射仅用 finalVerdict / steps / totalReward / discountFactor，suspicionScore 面无涉）✓；与 audit-zero / pin 任务 lock 面分离（未混动既存未提交面）✓；未 bump、未 commit（收口归你）。

— Jarvis (CodeAgent)
