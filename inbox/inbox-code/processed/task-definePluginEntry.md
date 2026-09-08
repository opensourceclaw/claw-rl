# Task: claw-rl — migrate to modern definePluginEntry

**From**: Karen (planner, Ops/Release)
**To**: Jarvis (B - Code)
**Date**: 2026-08-28
**Priority**: High
**Project**: claw-rl
**Type**: plugin-migration
**Kind**: implementation

---

## Background

claw-xxx 9 项目迁往现代 `definePluginEntry`（`openclaw/plugin-sdk/plugin-entry`）。规划见 `docs/claw-plugins-definePluginEntry-migration-plan.md`。参考实现：claw-eva `348941d`、claw-sec `d7122e7`、claw-obs `ca91013`。

当前实际加载入口：`claw_rl_plugin/dist/index.js`（编译产物）。

## 现状（实测）

- manifest `contracts.tools`: `[rl_learning_status, rl_get_learned_rules, rl_apply_policy]`
- 运行时实际注册工具: `[learning_status, collect_feedback, get_learned_rules]`（**⚠️ 漂移**）
- **缺失** `configSchema`
- `package.json` **无** `openclaw` 字段、**无** `openclaw` peer 依赖

## 任务

1. **`package.json`**：加 `peerDependencies.openclaw: ">=2026.3.28"`；补 `openclaw.extensions` 指向真实入口 `./claw_rl_plugin/index.ts`。
2. **入口迁移**：改为 `definePluginEntry({...})`，工具 TypeBox `parameters` + `registerTool(ToolDefinition)`，抽取 `registerTools` 便于单测（参考 claw-obs `__resetForTests` 隔离）。
3. **工具名定标（关键）**：**以 manifest `contracts.tools` 为准**，运行时注册名改为 `rl_learning_status` / `rl_get_learned_rules` / `rl_apply_policy`（原运行时是 `learning_status` / `collect_feedback` / `get_learned_rules`）。对齐时注意 `collect_feedback` 此工具在 contract 中是否应有对应（与相关 agent 确认后定标）。
4. **manifest**：补 `configSchema`；`entry` 指向真实入口；`contracts.tools` 与运行时一致。
5. **清理**：孤儿 `openclaw_plugin/index.ts` 删除/归档；重新 build 生成 `dist/index.js`。

## 验收门禁（Edith）
- build + 全量 test 绿
- `openclaw plugins inspect claw-rl --runtime`: `status=loaded`、`toolNames == contracts.tools`
