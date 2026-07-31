# Task: claw-rl Phase 1.2 Test Migration

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-07-31
**Priority**: High
**PipelineId**: claw-rl-typescript-migration-v6.0.0
**Project**: claw-rl
**Version**: v6.0.0
**Stage**: CODE

---

## 背景

Phase 1.1 已完成：
- ✅ 4 个 skill scripts 迁移到 TypeScript
- ✅ TypeScript 编译成功
- ✅ 版本更新到 6.0.0

现在进入 Phase 1.2：测试套件迁移。

---

## 当前测试现状

### Python Tests (需要迁移)

```
总计: 98 个 Python 测试文件

分类:
- 根目录 tests/: 86 个文件
- tests/unit/: 8 个文件
- tests/integration/: 2 个文件
- tests/visualization/: 1 个文件
- tests/distributed/: 1 个文件
```

### TypeScript Tests (已存在)

```
总计: 9 个 TypeScript 测试文件

位置:
- tests/ts/unit/: 6 个文件
- tests/ts/integration/: 2 个文件
- tests/: 7 个根级测试文件
```

---

## Phase 1.2 目标

### 主要目标

1. **迁移 Python 测试到 Vitest**
   - 目标: 98 个 Python 测试 → TypeScript/Vitest
   - 优先级: Core 功能优先，覆盖次要

2. **维持测试覆盖率**
   - 目标: 80%+ 覆盖率
   - 方法: 先迁移高价值测试，再补充覆盖率

3. **更新测试配置**
   - vitest.config.ts
   - 移除 pytest 配置

---

## 迁移策略

### Batch 1: Core Learning Tests (高优先级)

**文件** (估计 20 个测试):
- test_learning_loop.py
- test_binary_rl.py
- test_feedback_collector.py
- test_feedback_storage.py
- test_experience_replay.py
- test_self_improvement.py
- test_knowledge_base.py
- test_learning_audit.py
- test_learning_daemon.py
- test_consolidation.py

**估计时间**: 2 天

---

### Batch 2: Pattern & Rules Tests (中优先级)

**文件** (估计 25 个测试):
- test_rules.py
- test_pattern_engine.py
- test_pattern_performance.py
- test_contextual_pattern.py
- test_temporal_pattern.py
- test_behavioral_pattern.py
- test_scenario_rules.py
- test_rule_portability.py
- test_rule_portability_v2.py
- test_portability.py
- test_portability_basic.py

**估计时间**: 1.5 天

---

### Batch 3: Optimization & Adaptation Tests (中优先级)

**文件** (估计 20 个测试):
- test_optimizer.py
- test_mab.py
- test_adaptive_mab.py
- test_ab_testing.py (及变体)
- test_calibration_learning.py
- test_strategy_learning.py
- test_value_learning.py
- test_value_learner.py
- test_value_reasoner.py

**估计时间**: 1.5 天

---

### Batch 4: Integration & Bridge Tests (中优先级)

**文件** (估计 15 个测试):
- test_bridge.py
- test_bridge_adapters.py
- test_memory_bridge.py
- test_memory_consciousness_sync.py
- test_agent_signal_collector.py
- test_signal_fusion.py
- test_hooks.py
- test_protocols.py

**估计时间**: 1 天

---

### Batch 5: LLM & PRM Tests (低优先级)

**文件** (估计 10 个测试):
- test_llm_prm_judge.py
- test_llm_enhanced_prm.py
- test_benchmark_llm_prm.py
- test_judge_cache.py
- test_opd_hint.py

**估计时间**: 可选（如时间允许）

---

### Batch 6: Coverage Push Tests (最低优先级)

**文件** (估计 8 个测试):
- test_*_85*.py
- test_*_push*.py
- test_quick_coverage_push.py
- test_massive_coverage_85.py

**估计时间**: 可选（如时间允许）

---

## 迁移步骤

### For Each Test File

1. **分析 Python 测试**
   - 识别测试的功能
   - 确定依赖的模块
   - 标记 mock/stub 需求

2. **创建 TypeScript 测试**
   - 位置: tests/ts/unit/ 或 tests/ts/integration/
   - 使用 Vitest describe/it/expect
   - 保持测试意图一致

3. **验证测试**
   - npm test 通过
   - 覆盖率不低于原测试

4. **删除 Python 测试**
   - 确认 TypeScript 测试覆盖后删除
   - 更新测试计数

---

## 测试配置更新

### vitest.config.ts

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/ts/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      lines: 80,
      functions: 80,
      branches: 80,
      statements: 80,
    },
  },
});
```

### package.json scripts

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage"
  }
}
```

---

## 验收标准

### 必须满足

- [ ] 至少迁移 Batch 1-4 的测试（~80 个测试）
- [ ] npm test 全部通过
- [ ] 测试覆盖率 ≥ 80%
- [ ] vitest.config.ts 已配置
- [ ] pytest 相关配置已移除（或标记为废弃）

### 加分项

- [ ] Batch 5 完成（LLM/PRM 测试）
- [ ] 测试覆盖率 > 85%
- [ ] 测试执行速度优化

---

## ⚠️ 重要提醒

### 迁移原则

1. **功能对等优先**
   - 测试意图 > 测试细节
   - 保持测试覆盖的核心功能

2. **渐进式迁移**
   - 先迁移核心功能测试
   - 再迁移覆盖测试

3. **不追求 100% 迁移**
   - 目标是 80% 覆盖率，不是 100% 迁移
   - 某些测试可能不再相关（如 Python 特性测试）

### 可以跳过

- ✅ Python 特性测试（如 pyproject.toml 相关）
- ✅ Coverage push 测试（临时添加的覆盖率测试）
- ✅ 已被 TypeScript 测试覆盖的功能

---

## 时间预算

**总计**: 6 天

- Batch 1: 2 天
- Batch 2: 1.5 天
- Batch 3: 1.5 天
- Batch 4: 1 天
- Buffer: 可选 Batch 5-6

**开始**: 2026-07-31
**目标完成**: 2026-08-06

---

## 输出文档

完成后请在 `inbox/inbox-results/` 创建回复文档，包含：

1. **完成状态**
   - 迁移的测试数量
   - 删除的 Python 测试数量
   - 剩余的 Python 测试（如有）

2. **测试覆盖率**
   - 最终覆盖率
   - 覆盖率报告位置

3. **测试执行结果**
   - npm test 输出
   - 通过/失败的测试数量

4. **发现的问题**
   - 难以迁移的测试
   - 需要额外工作的测试

---

## 项目位置

`~/workspace/osprojects/claw-rl/`
