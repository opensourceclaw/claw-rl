# Task: claw-rl v6.2.0 — Automatic Feedback Collection

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-08-11
**Stage**: PLAN → CODE → BUILD → TEST
**Priority**: P1
**PipelineId**: pipeline-20260811-rlv620
**Project**: claw-rl
**Version**: v6.2.0

---

## 背景

claw-rl v6.1.0 反馈收集为手动，无自动捕获机制。迭代计划见 `docs/roadmaps/v6.2.0-auto-feedback-iteration-plan.md`。

项目路径: `/Users/liantian/workspace/osprojects/claw-rl/`

---

## 当前状态

- 版本: 6.1.0
- 构建: ✅ `npx tsc --noEmit` 通过
- 测试: ✅ 237 tests (29 test files)
- Git: main 分支，clean（忽略文件除外）

---

## 目标

实现任务完成时自动收集 RL 反馈，而非手动触发。

---

## 开发范围

### 1. 任务完成 Hook（`src/hooks/TaskCompletionHook.ts`）

- 监听任务生命周期完成事件
- 触发自动反馈捕获
- 支持 enable/disable 配置开关

### 2. 奖励信号推导器（`src/reward/SignalDeriver.ts`）

- 从 success/failure/time 指标推导奖励值
- 可配置奖励映射表：
  - success → +1.0
  - failure → -0.5
  - timeout → -0.3
  - time_efficiency → +0.0 ~ +0.5（线性映射）
- 奖励聚合：单任务 → episode reward

### 3. 反馈去重器（`src/feedback/Deduplicator.ts`）

- 基于 task_id + timestamp 去重
- 滑动窗口（默认 1 小时）
- 防止同一任务重复计数

### 4. 自动反馈收集器（`src/feedback/AutoFeedbackCollector.ts`）

- 组合 Hook + SignalDeriver + Deduplicator
- 统一入口：`collect(taskResult) → FeedbackEntry`
- 结构化输出：
```typescript
interface FeedbackEntry {
  taskId: string;
  timestamp: number;
  reward: number;
  signals: {
    success: boolean;
    durationMs: number;
    efficiency: number;
  };
  rawOutcome: TaskOutcome;
}
```

### 5. 配置扩展

扩展 `src/config.ts` 或 package.json config：
```json
{
  "config": {
    "auto_feedback": true,
    "feedback": {
      "dedupWindowMs": 3600000,
      "rewardMapping": {
        "success": 1.0,
        "failure": -0.5,
        "timeout": -0.3,
        "efficiencyMaxBonus": 0.5
      }
    }
  }
}
```

### 6. DevClaw 管道集成

在 `src/rl_system.ts` 或 `src/learning_loop.ts` 的管道流程中插入反馈收集步骤：
```
PLAN → CODE → BUILD → TEST → [FEEDBACK_COLLECT] → RELEASE
```

---

## 测试需求

### 新增测试文件（目标 +12）

| # | 测试文件 | 测试内容 | 预期 Test 数 |
|:--|:---|:---|:--:|
| 1 | `tests/ts/unit/hooks/task_hook.test.ts` | TaskCompletionHook 生命周期 | 5-8 |
| 2 | `tests/ts/unit/reward/signal_deriver.test.ts` | 奖励信号推导 | 6-8 |
| 3 | `tests/ts/unit/feedback/deduplicator.test.ts` | 去重逻辑 | 5-7 |
| 4 | `tests/ts/unit/feedback/auto_collector.test.ts` | 自动收集器组合 | 6-8 |
| 5 | `tests/ts/unit/feedback/collector_config.test.ts` | 配置加载 & 校验 | 4-6 |
| 6 | `tests/ts/unit/feedback/feedback_entry.test.ts` | FeedbackEntry 结构 | 3-5 |
| 7 | `tests/ts/unit/integration/task_to_feedback.test.ts` | 端到端：任务→反馈 | 5-7 |
| 8 | `tests/ts/unit/integration/feedback_to_learning_loop.test.ts` | 反馈→学习回路 | 4-6 |
| 9 | `tests/ts/unit/integration/dedup_integration.test.ts` | 去重集成 | 4-5 |
| 10 | `tests/ts/unit/reward/edge_cases.test.ts` | 边界情况（null/undefined/空） | 5-7 |
| 11 | `tests/ts/unit/feedback/serialization.test.ts` | JSON 序列化/反序列化 | 4-5 |
| 12 | `tests/ts/unit/feedback/batch_collection.test.ts` | 批量收集 & 去重 | 4-5 |

**总计**: 约 55-77 新测试

### 现有测试
- 所有 29 个现有测试文件必须继续通过 (237 tests)
- **无回归**

---

## 验收标准

- [ ] TaskCompletionHook 自动捕获任务完成事件
- [ ] SignalDeriver 正确推导成功/失败/超时/效率奖励
- [ ] Deduplicator 在 1h 窗口内去重
- [ ] AutoFeedbackCollector 组合逻辑正确
- [ ] 配置可热开关（enable/disable）
- [ ] `npx tsc --noEmit` 零错误
- [ ] `npm run test` 全部通过（237 + 新增 ≥ 290 tests）
- [ ] Package.json 版本 6.1.0 → 6.2.0
- [ ] CHANGELOG.md 追加 v6.2.0 条目
- [ ] Git commit 清晰、atomic

---

## 输出文档

完成后请在 `inbox/inbox-results/` 创建 `pipeline-20260811-rlv620-complete.md`。

---

## ⚠️ 提醒

- ❌ **不要创建 GitHub Release**（RELEASE 阶段由 Friday 执行）
- ❌ **不要 push 到远端**（由 Friday 最终验收后统一操作）
- ✅ 遵循项目 inbox 协议 v3.6
- ✅ 全部实现 TypeScript，零 Python
- ✅ 遵循现有代码风格：ESM (`"type": "module"`), vitest

---

## 项目位置

`/Users/liantian/workspace/osprojects/claw-rl/`

---

**启动时间**: 2026-08-11 17:29 GMT+8
**预期工时**: 1 个 iteration
