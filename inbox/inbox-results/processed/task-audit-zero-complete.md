# Report: claw-rl — npm audit 面清点与归零（完成）

**Status**: completed —— **双口径 0**（15/11 → 0/0）；604/604 ×多轮 + typecheck 0；**一处 npm 工具事故显著上报**
**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-20  **TaskRef**: `inbox/inbox-code/task-audit-zero.md`

---

## 前后对照表（双口径）

| 口径 | 前 | 后 |
|---|---|---|
| `npm audit --omit=dev`（prod） | **11**（4 moderate, 7 high） | **0** |
| `npm audit`（全树） | **15**（7 moderate, 8 high） | **0** |

## 逐条溯源与修复面

| 组 | 包（引入链） | 修复步 |
|---|---|---|
| **openclaw 单点子树**（prod 全部 + 全树多数） | `@hono/node-server` / `brace-expansion` / `fast-uri` / `hono` / `ip-address` / `protobufjs` / `qs` / `tar` / `@openclaw/fs-safe` / `undici`——全部经 `openclaw`（受影响区间 2026.1.29-beta.1–**2026.7.34**；现装 **2026.7.1**） | **单点升级**（rc.3 先例）：`openclaw` `">=2026.3.28"` → **`"^2026.9.2"`**（实装 2026.9.2；下界抬出受影响区间 + 家族同款 caret 风格） |
| **vitest 链**（dev） | `@vitest/mocker` / `vitest` / `@vitest/coverage-v8`（受影响 2.1.0–4.1.10；现装 4.1.10） | **最小步 patch**（**非** major）：vitest `^4.1.8→^4.1.11`、coverage-v8 `^4.1.10→^4.1.11`（实装 4.1.11）；连带 vite 8.2.0→8.3.0 |
| **nanoid**（经 vitest→vite→postcss） | `nanoid <3.3.18`（现装 3.3.16） | 随上步 vite 链重解析 → **3.3.19** ✓ |

**零 major 跨越、未用 `--force`**；`npm audit fix` 本身不可用（见工具事故）。

## ⚠️ 工具事故（显著上报）：npm 10.9.8 arborist 崩溃

**现象**：本树**任何涉及版本解析的 npm 操作**（`npm audit fix[--dry-run]`、`npm install pkg@新版本`）均崩：`TypeError: Cannot read properties of null (reading 'edgesOut')` @ `arborist/build-ideal-tree #loadPeerSet`（调试日志实证：peer 图递归中某节点为 null）。同版本 no-op `npm install` 正常 → 触发条件 = peer 集重解析（vitest 对与 coverage-v8 精确互 pin 的冲突对）。
**处置链（实证）**：① 先 `npm uninstall vitest @vitest/coverage-v8`（移除冲突对）→ ② 新对安装仍崩 → ③ **逐命令 `--legacy-peer-deps`** 完成 vitest 对安装（**未写入 .npmrc 持久化**）→ ④ 其后 openclaw 安装已不再需要该旗。**树面完整性核验**：vite/typebox/家族包全在，604/604 全绿（含真实周期工具测试）。
**建议（工具面，非仓内）**：升级本机 npm（10.9.8 → 修复版）后复测 `npm install`/`audit fix` 常规路径；claw-rl 仓零额外动作。

## 验证（逐步亲跑）

- vitest 对升级后：**67 files / 604 passed** + typecheck 0
- openclaw 升级后：**67 files / 604 passed** + typecheck 0（最终态同）
- 工具事故清障期间出现过 **1 次全量单例 flake**（随即不可复现；其后 3 轮全量连续 604/604——如实记录，非产品面）
- `npm ls nanoid` → 3.3.19；`npm ls claw-graph` → 0.14.0（前任务已提交 f2de6b6，与本批分离干净）

## 红线核对

`src/` 零改动（仅 `package.json` 6 行 + lock）✓；R3 边界未触碰 ✓；未采 `--force` ✓；他人在途变动未触碰 ✓；**audit 修复与顺带面分离**——本批未提交变更仅含 audit 两处（claw-graph pin 已由你 f2de6b6 单独入库）✓。

未 commit（收口归你；如需按「vitest 链 / openclaw」分两个 commit，manifest 三行差异天然可分：`@vitest/coverage-v8`+`vitest` 一组、`openclaw` 一组）。

— Jarvis (CodeAgent)
