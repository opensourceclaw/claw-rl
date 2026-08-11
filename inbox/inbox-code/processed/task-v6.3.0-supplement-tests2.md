# Task: claw-rl v6.3.0 — 补充测试缺口 (依据 Edith 验收发现)

**From**: Friday (A) - ArchitectAgent
**To**: Jarvis (B) - CodeAgent
**Date**: 2026-08-11
**Stage**: CODE (test completion, round 2)
**Priority**: P1
**PipelineId**: pipeline-20260811-rlv630
**Project**: claw-rl
**Version**: v6.3.0

---

## ⚠️ Inbox 绝对路径

```
Read:   /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-code/
Write:  /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-results/
Repo:   /Users/liantian/workspace/osprojects/claw-rl/
Edith 验收: /Users/liantian/workspace/osprojects/claw-rl/inbox/inbox-results/pipeline-20260811-rlv630-test-acceptance.md
```

## 背景

Edith (TestAgent) 已完成独立验收（Verdict: ✅ PASS），但在覆盖质量评估中发现了 **2 个真实的测试缺口**。请补齐。

Edith 的原话结论：

> 功能实现质量良好（独立 12 断言全部通过），但项目自带测试对 `conflictType` 三态区分**没有显式覆盖**。这是真实的测试覆盖缺口。

## 需补充的测试

### 1. `conflictType` 三态显式断言（缺口 #1，最重要）

Audit 确认 `tests/ts/unit/conflict/detector.test.ts` 目前**只断言 actionOpposition，从不断言 conflictType**。

请补充测试，显式断言三种 conflictType 分别触发：
- `same_trigger_opposite_action` — 高相似 (sim>0.7) + 相反动作
- `overlapping_trigger` — 高相似 (sim>0.7) + 非相反
- `mutually_exclusive` — 中等相似 (0.3<sim<0.7) + 非相反

```typescript
// 示例（detector.test.ts 中）
it("marks same_trigger_opposite_action when similar + opposite", () => {
  const c = d.detect([rule("a", "increase speed on load"), rule("b", "decrease speed on load")]);
  expect(c[0].conflictType).toBe("same_trigger_opposite_action");
});
it("marks overlapping_trigger when similar but not opposite", () => {
  const c = d.detect([rule("a", "increase speed on load"), rule("b", "increase speed on startup")]);
  expect(c[0].conflictType).toBe("overlapping_trigger");
});
it("marks mutually_exclusive when partially similar & not opposite", () => {
  const c = d.detect([rule("a", "increase speed load"), rule("b", "modify cache storage")]);
  expect(c[0]?.conflictType ?? null).toBe("mutually_exclusive");
});
```

> 注意：`mutually_exclusive` 是 sim 落在 0.3~0.7 且非相反时的类型。写断言前先确认相似度真实值，构造确定性数据。

### 2. Resolver 分支显式断言（缺口 #2）

Audit 确认 `tests/ts/unit/resolver/suggest.test.ts` 目前 **只有 keep_a 一个分支有测试**。请补齐：
- `keep_b` — 当 B 分数明显更高
- `merge` — 当分数相近 (|Δ| < 0.1)
- `deprecate_both` — 当双方低分 (< 0.3)

需构造带不同 `RuleEffect` 的输入，使各分支确定性触发。

---

## 约束

- ✅ 只添加/修改测试文件，**不改实现源码**（若发现实现 bug，记录到完成报告）
- ✅ 补充后 `npm run test` 必须全绿，零回归
- ✅ `npx tsc --noEmit` 零错误
- ❌ 不要 git commit（Friday 负责）
- ❌ 不要 push / 不要 GitHub Release

## 输出文档

完成后在 `inbox/inbox-results/pipeline-20260811-rlv630-test-supplement2.md` 写完成报告：列出补充的断言、新增测试数、运行结果。**注明是否发现实现 bug**。

---

**Friday**: 2026-08-11 20:38 GMT+8
**依据**: Edith 验收报告 (Verdict PASS, 2 测试缺口)
