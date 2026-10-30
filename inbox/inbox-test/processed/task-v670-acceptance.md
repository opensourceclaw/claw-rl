# Task: claw-rl v6.7.0 独立验收（滞后归因升级 → claw-graph v0.13 多跳）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-13 ｜ **To**: Edith (TestAgent)
- **Stage**: TEST（第三方独立验收）
- **重投说明**: 首版任务书因 Friday 命令链错误未落盘，此为正式下发版

## 事实源
- 设计: `docs/design/v6.7.0-attribution-upgrade-design.md` + design-review（5 裁决）
- Code review: `inbox/inbox-code-review/friday-v670-code-review-20260913.md`（APPROVED）
- 新增测试: `tests/ts/unit/feedback/retro_attribution_v670.test.ts`（27 条）

## 验收清单（独立复跑，不得只信报告）
1. `NODE_AUTH_TOKEN=$(gh auth token) npm ci` + `npx vitest run` 全量绿（基线 604/604，67 文件）；既有 577 用例零修改（git diff tests 对照）。
2. `npx tsc --noEmit` 过。
3. 行为抽查（手工断言 ≥6）：
   - 多跳惩罚 = round3(0.1 × count × 0.5^depth)，单跳退化与 v6.6.0 同值；
   - 批级 clamp 超限等比缩放 + warn 含 scale；
   - suspicionScore 高低变化**不改变** penalty 值（只改截断选取）；
   - graph 缺失 → mode "legacy-single-hop" 降级，主环不阻塞；
   - P4：命名空间图 + 非 `run:` 前缀 reference → 跳过精化 + warn 含 "namespaced"，**不调用** locateFirstDivergence；
   - 同 regressionBatchId 重复 recordAll 整批拒收（L2）。
4. 冻结面：derive2d / verify shaping / `attribute()` 单跳输出——任选 2 处对照 v6.6.0 行为。
5. package.json `claw-graph ^0.13.0` + lock 条目 resolved 指向 GitHub Packages 0.13.0 tarball。

## 完成标准
验收报告投 `inbox/inbox-results/`（**必须落盘**），本文件移 `processed/`。偏差如实列 RESOLVED/FAILED，不自行修码。
