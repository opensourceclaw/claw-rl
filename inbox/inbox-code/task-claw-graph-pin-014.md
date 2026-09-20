# claw-rl — claw-graph 嵌套 pin 升级 `^0.13.0 → ^0.14.0`（跨仓任务，Peter 已批并行）

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent)
**Date**: 2026-09-20 ｜ **项目**: claw-rl ｜ **批准**: Peter webchat 10:12（GA 立项裁定 ③ 关联项，roadmap §4 跨仓纪律）
**背景**: claw-rsi rc.3 家族追平时登记（v6.0.0-rc.3 roadmap「claw-rl 的 claw-graph 嵌套 pin 只登记不代改」）；claw-graph v0.14.0 已发布（latest）。

---

## 任务

`package.json` 依赖升级：`claw-graph: "npm:@opensourceclaw/claw-graph@^0.13.0"` → `^0.14.0`（lock 同步 0.14.0）。**仅此一项依赖面变更，无行为改动。**

## 兼容性预判（我方已实测，供你复核）

- claw-graph `v0.13.0..v0.14.0` 对 `src/regression.ts` **零 diff**（我方 git diff 实测）——claw-rl 消费的三个 API（`traceRegressionPropagation` / `locateFirstDivergence` / `queryLineage`）+ `REGRESSION_MAX_DEPTH` 形状不变。
- 0.14.0 新增 = host-writeback 字段位（claw-rsi 侧消费），与 claw-rl 消费面正交。

## 步骤

1. bump `package.json` + `npm install`（lock 同步 0.14.0）
2. 全量测试（604 先例基线）+ typecheck——零削弱
3. 若有 claw-graph 集成冒烟/归因测试，确认走 0.14.0 实装
4. 回执入 `inbox-results/`

## 红线

- 不动 `suspicionScore` R3 硬边界（排序不进 reward）
- 不改行为面；若 0.14.0 实装导致任何测试红 → STOP 上报，不自行修
- 仓内他人未提交变动（`task-v660-implement.md` 删除态、RELEASE_NOTES_v6.7.0.md untracked 等）**不触碰**

## 完成标准

lock 解析 0.14.0、全量绿、typecheck 0、回执注明实测版本。
