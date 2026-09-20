# claw-rl — npm audit 面清点与归零（GA 后任务，Jarvis 10:24 回执上报转入）

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent)
**Date**: 2026-09-20 ｜ **项目**: claw-rl ｜ **来源**: `task-claw-graph-pin-014-complete.md` 观察项（`npm audit fix` 有可用修复，非彼任务范围未动）

## 任务

1. `npm audit` 全树清点（prod / dev 两口径分开报），逐条溯源引入链
2. **最小步修复优先**：`npm audit fix` 能解且不跨 major 的直接修；**需要升 major 的逐项列出**（包 / 现装版本 / 目标版本 / 引入链 / 破坏面预判），**不采 `--force`**（rc.3 先例纪律）
3. 跨 major 项若全经单点引入（如 openclaw），参照 claw-rsi rc.3 先例：单独 commit 升级 + 全量测试守卫 + 可 revert
4. 每步全量测试（604 基线，pin 升级后同数）+ typecheck 零削弱

## 红线

- 与 claw-graph pin 任务同款纪律：R3 边界零源码改动、测试红即 STOP、他人在途变动不触碰
- 修复分 commit：audit 修复与任何顺带面分开，回执逐 commit 说明

## 完成标准

prod 口径 vulnerabilities = 0（或逐条列明不可修原因上报）；全量绿；回执含双口径前后对照表。
