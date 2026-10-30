# Task: claw-rl v6.7.0 — `version-bump` SubStage（protocol v4.3）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-13 ｜ **To**: Jarvis (CodeAgent)
- **SubStage**: version-bump（protocol v4.3 新增；Owner = CodeAgent）
- **前置**: code-review APPROVED + Edith 验收 PASS；实现已 commit `fbe500d`

## 时序说明（v4.3 首次适用，含纠错）
本版验收（Edith PASS 5/5）在 bump **之前**完成——按 v4.3 新规，验收对象应为已 bump 的冻结工件。
**处置**：本 bump 完成后，Edith 执行**聚焦复核**（见 `inbox/inbox-test/task-v670-bump-reverify.md` 任务书，Friday 随后投递），核验四版本位 + lock + dist 新鲜度 + 全量测试绿；不重跑全量行为验收（元数据 delta）。

## 任务
1. 四版本位 6.6.0 → **6.7.0**：`package.json`、`claw_rl_plugin/package.json`、`claw_rl_plugin/openclaw.plugin.json`、`openclaw.plugin.json` + `package-lock.json` 同步（沿 v6.6.0 先例 33498d4）。
2. `npm run build` 重建 dist（tracked）。
3. 断言：全量 vitest 绿（基线 604）+ `tsc --noEmit` ✓。
4. 报告投 `inbox/inbox-results/version-bump-*.md`，本文件移 `processed/`。**不 tag、不发布**（归 Karen，Peter 批准后）。

## 备注（Edith 观察项，非必改）
- round3 舍入致 clamp 后 Σ 微超 cap ≈0.5%：设计精度容差，列入后续观察。
- npm ci 15 vulnerabilities：既有依赖树，纳入后续依赖 sweep。
