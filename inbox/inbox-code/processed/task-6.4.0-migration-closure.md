# Task: claw-rl v6.4.0 — TS Migration Closure（实现收尾 + P1 清理 + 版本 bump）

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-08-13
**Stage**: CODE → BUILD → TEST
**Priority**: P1
**PipelineId**: pipeline-20260813-rlv6x-migration-closure
**Project**: claw-rl
**Version**: v6.4.0

---

## ⚠️ Inbox 绝对路径

```
Read:   /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-code/
Write:  /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-results/
Plan:   /Users/liantian/workspace/osprojects/claw-rl/docs/architecture/ADR-009-python-module-tri-state-disposition.md
Repo:   /Users/liantian/workspace/osprojects/claw-rl/
```

## 背景

claw-rl 源码已 100% TS 化，但迁移未闭环：98 个 Python 僵尸测试 + 8 个 TS 侧无对应实现的功能域。
审计报告：`.devclaw/migration-completeness-report.md`
三态裁决账本：`docs/architecture/ADR-009-python-module-tri-state-disposition.md`

## 当前状态

- Friday 已落盘部分源码（见下），需你复验/修正 + 清理 + 版本 bump。
- 版本: 6.3.0
- 构建/测试: 未复验（Friday 上下文无 exec 实测过，需你跑）

## Friday 已落盘的源码（供复验，勿重复造）

- `src/pattern/`：temporal / behavioral / contextual / anomaly / engine / index（.ts）—— 4 个子识别器 + 聚合引擎
- `src/values/`：value_learner / value_reasoner / scenario_rules / index（.ts）—— 含自包含 InMemoryValueStore
- `src/ethics/`：rule_base / index（.ts）—— 7 条默认规则
- `src/security/`：injection_detector / index（.ts）—— 4 条注入防护模式
- 测试：`tests/pattern.test.ts`、`tests/values.test.ts`、`tests/ethics.security.test.ts`
- `src/index.ts` 已导出以上模块

## 你的开发任务

### 1. 复验 + 修正（跑 build/test，修编译错误与断言）
- `npm run build`（tsc）零错误；`npm test`（vitest）全绿。
- 已知需修的两处断言：
  - `tests/values.test.ts` medical 场景：`check_scenario("诊断", MEDICAL)` 因 "诊断" 不含任何 prohibited 关键词（如 "确诊"/"diagnosed as"），实际 `passed === true`，需改用含 prohibited 关键词的文本。
  - `tests/pattern.test.ts` periodic 断言 `every(...PERIODIC)` 可能过严（同批数据会同时触发 trending 等），需放宽为 `some(...PERIODIC)` 或显式传 pattern_types 过滤。

### 2. P1 清理（`trash` 优先，禁止 `rm -rf`）
- 98 个 Python 僵尸测试（`tests/*.py`，全部 `ModuleNotFoundError` import 失败）→ 归档到 `archive/` 或删除。
- 删 `build/lib/claw_rl/`（50 个 .py）、`src/claw_rl.egg-info/`、`src/claw_rl/`（24 个空目录）、`src/memory_strategy_selector.js` 编译残留。
- 评估 `scripts/*.py`（track_openclaw/start_daemon/bridge/stop_daemon）是否仍需（daemon 已 TS 化则删）。

### 3. 版本更新
- `package.json`: `6.3.0` → `6.4.0`
- `CHANGELOG.md`: 加 `[6.4.0]` 条目（补迁 pattern/values/ethics + 捞 injection_detector；清理 98 僵尸测试与打包残留；ADR-009 三态处置；测试增量）。

## 验收标准

- [ ] `npm run build` 零错误零警告
- [ ] `npm test` 全绿（含新增 pattern/values/ethics/security 测试，零回归）
- [ ] 98 僵尸测试已归档/删除；build/lib、egg-info、空目录、.js 残留已清理
- [ ] `package.json` = 6.4.0；CHANGELOG 有 `[6.4.0]`
- [ ] 未用 `rm -rf` 破坏非目标文件
- [ ] **不要 git commit / 不要 push / 不要 release**（Friday 统一提交）

## 输出文档

完成后在 `inbox/inbox-results/pipeline-20260813-rlv6x-migration-closure-complete.md` 创建完成报告。

## ⚠️ 提醒

- ✅ 三权分立：Jarvis 不 commit，由 Friday 提交
- ❌ 不要 push / 不要 GitHub Release
- ✅ TypeScript + ESM (`"type": "module"`) + Vitest
- ✅ 遵循 `docs/protocol/inbox-protocol.md` v3.6（绝对路径协议）

---

**启动时间**: 2026-08-13 08:24 GMT+8
