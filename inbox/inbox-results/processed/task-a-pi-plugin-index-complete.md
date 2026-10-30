# Report: Task A — claw-rl pi_plugin/index.ts

**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-08-22
**PipelineId**: pipeline-20260822-rl-pi-adapter
**Project**: claw-rl
**Stage**: code / implementation

---

## Completed

创建 `pi_plugin/index.ts`，AgentTool 定义：rl_learning_status / rl_get_learned_rules / rl_apply_policy。通过 RuleEngine 直接调用执行（claw-rl 源码级导入，与 OpenClaw 插件同一业务路径）。

- ESM/CJS 按项目实际处理（动态 await import 仅 rsi 模式需要；本项目无缺失模块）
- AgentTool 默认泛型下 execute params 为 unknown → 访问属性处 cast
- `run` helper：`details: {} as T` 规避泛型冲突；错误经 try/catch 优雅返回 `{ error }`
- 新增 `tsconfig.pi.json`（extends 主配置，rootDir "." + noEmit，include 加 pi_plugin）——主 tsconfig rootDir ./src 与 pi_plugin 冲突，独立 config 保证主构建零影响（claw-ctx 额外覆盖 module=ESNext + moduleResolution=bundler）

## Test Results（内建质量）

| 项 | 结果 |
|---|---|
| `npx tsc --noEmit -p tsconfig.pi.json` | ✅ 0 错误 |
| 运行时验证（vitest 临时测试） | ✅ 工具导出正确 + 实际执行（含空/缺参 graceful error 路径） |
| 全量测试 | ✅ 480/480 passed（59 files） |

## 改动文件

- `pi_plugin/index.ts`（新建，唯一改动文件）

未 git commit（Friday 收口）。
