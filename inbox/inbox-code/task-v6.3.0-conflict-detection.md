# Task: claw-rl v6.3.0 — Learning Effect Tracking & Rule Conflict Detection

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-08-11
**Stage**: CODE → BUILD → TEST
**Priority**: P1
**PipelineId**: pipeline-20260811-rlv630
**Project**: claw-rl
**Version**: v6.3.0

---

## ⚠️ Inbox 绝对路径

```
Read:   /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-code/
Write:  /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-results/
Plan:   /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-plan/v6.3.0-plan.md
Repo:   /Users/liantian/workspace/osprojects/claw-rl/
```

## 背景

claw-rl v6.2.0 (⚠ 已发布 v6.2.0) 自动收集反馈。但学习效果未被追踪，冲突规则可能共存。
迭代计划见 `inbox/inbox-plan/v6.3.0-plan.md`（或 `docs/roadmaps/v6.3.0-conflict-detection-iteration-plan.md`）。

## 当前状态

- 版本: **6.2.0**
- 测试: 314 tests / 41 files 全绿
- 构建: `npx tsc --noEmit` 零错误
- Git: main 分支

---

## 目标

追踪学习效果，检测规则冲突并提供解决建议。

---

## 开发范围

### 1. 学习效果指标（`src/effects/LearningEffectsTracker.ts`）

追踪每条规则的采纳率和随时间的成功率：

```typescript
// 建议接口
interface RuleEffect {
  ruleId: string;
  adoptionCount: number;    // 规则被实际采纳的次数
  successCount: number;     // 采纳后成功次数
  failureCount: number;
  adoptionRate: number;     // adoptionCount / totalEvaluations
  successRate: number;      // successCount / adoptionCount
  trend: "improving" | "stable" | "declining";  // 基于时间窗口的趋势
  lastUsedAt: number;
}

class LearningEffectsTracker {
  recordEvaluation(ruleId: string, adopted: boolean, success?: boolean): void;
  getEffect(ruleId: string): RuleEffect;
  getAllEffects(): RuleEffect[];
  // 趋势判断：比较最近窗口 vs 历史窗口成功率
}
```

集成点：对接 `src/rules/rule_engine.ts` 的 `collectFeedback()`（看是否注入 Hook）或 `AutoFeedbackCollector`。

### 2. 规则冲突检测（`src/conflict/RuleConflictDetector.ts`）

检测矛盾规则（同触发器、相反动作）：

```typescript
interface ConflictReport {
  conflictId: string;
  ruleA: LearnedRule;
  ruleB: LearnedRule;
  conflictType: "same_trigger_opposite_action" | "overlapping_trigger" | "mutually_exclusive";
  triggerSimilarity: number;   // 0-1
  actionOpposition: boolean;   // 动作是否相反
  severity: "low" | "medium" | "high";
  detectedAt: number;
}

class RuleConflictDetector {
  detect(rules: LearnedRule[]): ConflictReport[];
  compareRulePair(a: LearnedRule, b: LearnedRule): ConflictReport | null;
}
```

- 触发器相似度：基于规则 content/pattern 的词元/token 重叠或编辑距离
- 动作相反：对 `THEN <action>` 子句做语义判定（可选启发式，如动词否定、参数相反）

### 3. 冲突解决建议（`src/conflict/ConflictResolver.ts`）

```typescript
interface ResolutionSuggestion {
  conflictId: string;
  suggestedAction: "keep_a" | "keep_b" | "merge" | "deprecate_both";
  reasoning: string;
  score: number;  // 基于各规则的成功率/采纳率/置信度
}

class ConflictResolver {
  suggest(report: ConflictReport, effects: RuleEffect[]): ResolutionSuggestion;
  applyOverride(conflictId: string, decision: ResolutionSuggestion): void;  // 手动覆盖
}
```

---

## 测试需求

### 新增测试文件（目标 +12，约 60-77 新测试）

| # | 测试文件 | 内容 |
|:--|:---|:---|
| 1 | `tests/ts/unit/effects/tracker.test.ts` | LearningEffectsTracker 核心 + 窗口聚合 |
| 2 | `tests/ts/unit/effects/adoption_rate.test.ts` | 采纳率计算 |
| 3 | `tests/ts/unit/effects/success_rate.test.ts` | 成功率 + 时间衰减 |
| 4 | `tests/ts/unit/effects/trend_detection.test.ts` | improving/stable/declining 趋势 |
| 5 | `tests/ts/unit/effects/tracker_edge_cases.test.ts` | 边界（空/未知 ruleId/null） |
| 6 | `tests/ts/unit/conflict/detector.test.ts` | RuleConflictDetector 核心 |
| 7 | `tests/ts/unit/conflict/similarity.test.ts` | 触发器相似度计算 |
| 8 | `tests/ts/unit/conflict/opposition.test.ts` | 动作相反判定 |
| 9 | `tests/ts/unit/conflict/severity.test.ts` | 严重度评分 |
| 10 | `tests/ts/unit/resolver/suggest.test.ts` | 解决建议 |
| 11 | `tests/ts/unit/resolver/override.test.ts` | 手动覆盖 |
| 12 | `tests/ts/unit/integration/effects_conflict_pipeline.test.ts` | 端到端：effects → conflict → resolve |

**目标**: 314 + ~65 ≈ 380 tests

### 现有测试
- 所有 41 个现有测试文件必须继续通过 (314 tests) — **零回归**

---

## 验收标准

- [ ] LearningEffectsTracker 正确追踪采纳率/成功率/趋势
- [ ] RuleConflictDetector 可靠检测同触发器相反动作冲突
- [ ] ConflictResolver 建议可执行（keep/merge/deprecate）
- [ ] 手动覆盖支持
- [ ] `npx tsc --noEmit` 零错误
- [ ] `npm run test` 全部通过（314 + 新增 ≥ 370 tests）
- [ ] Package.json 版本 6.2.0 → 6.3.0
- [ ] CHANGELOG.md 追加 v6.3.0 条目
- [ ] **不要 git commit 代码**（git-commit 由 Friday 执行）
- [ ] **不要 push / 不要 GitHub Release**

---

## 输出文档

完成后在 `inbox/inbox-results/pipeline-20260811-rlv630-complete.md` 创建完成报告。

---

## ⚠️ 提醒

- ✅ **不要 git commit**（三权分立：Friday 提交）
- ❌ 不要 push 到远端
- ❌ 不要创建 GitHub Release（RELEASE 由 Friday/Karen/Peter）
- ✅ TypeScript + ESM (`"type": "module"`) + Vitest
- ✅ 遵循 `docs/protocol/inbox-protocol.md` v3.6（绝对路径协议）

---

**启动时间**: 2026-08-11 18:58 GMT+8
