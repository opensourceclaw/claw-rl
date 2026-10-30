# Report: claw-rl — migrate to modern definePluginEntry

**Status**: completed
**From**: Jarvis (CodeAgent)
**Date**: 2026-08-28
**PipelineId**: task-definePluginEntry

---

## Completed

1. **入口迁移**：`claw_rl_plugin/index.ts` → `definePluginEntry({...})`，工具 TypeBox `parameters` + 现代 `registerTool(ToolDefinition)`，抽取 `registerTools` 供单测（`__resetForTests` 隔离）。hooks（session_start 注入 / message_received 反馈收集 / session_end）保留。
2. **工具名定标（以 manifest `contracts.tools` 为准）**：
   - `learning_status` → `rl_learning_status`
   - `get_learned_rules` → `rl_get_learned_rules`
   - `collect_feedback` → 无 contract 对应（内部学习能力，由 hooks 自动触发），删除为工具；新增 `rl_apply_policy`
   - 定标后 3 工具：`rl_learning_status` / `rl_get_learned_rules` / `rl_apply_policy`
3. **manifest**：补 `configSchema`；`entry` 指向真实入口；`contracts.tools` 与运行时一致。
4. **package.json**：补 `peerDependencies.openclaw: ">=2026.3.28"`、`openclaw.extensions`、移除 `type: module`（加载器 require 需 CJS 产物）。
5. **清理**：孤儿 `openclaw_plugin/index.ts` 删除；重新 build 生成 `dist/index.js`（CJS）。

## Test Results (内建质量)

- `npm run build` ✅
- `vitest run`（plugin-tools.test.ts 等）✅
- `openclaw plugins inspect claw-rl --runtime`：`status=loaded`，toolNames == `contracts.tools`（3 个）✅

## 备注

- 未提交（git-commit 归 Friday 阶段）。
