# Task: claw-rl v6.1.0 Capability Layer 迁移

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-07-31
**Priority**: High
**Version**: v6.1.0

---

## 背景

根据 [devclaw-capability-architecture-evolution.md](./devclaw-capability-architecture-evolution.md)，claw-rl 需要实现 IRLearningCapability 接口注册。

项目路径: `/Users/liantian/workspace/osprojects/claw-rl/`

---

## 当前状态

- 版本: 6.0.0
- 构建: ✅ 通过
- 测试: 230 tests 通过

---

## 目标

定义并实现 IRLearningCapability 接口，向 OpenClaw 注册为自定义 Capability。

---

## 开发范围

### 1. 定义 IRLearningCapability 接口

```typescript
// src/capabilities/IRLearningCapability.ts
export interface IRLearningCapability {
  // 运行一个 RL 循环
  runCycle(input: unknown): Promise<RLCycleResult>;
  
  // 挖掘模式
  minePatterns(): Promise<Pattern[]>;
  
  // 获取奖励
  getReward(action: unknown, outcome: unknown): Promise<number>;
  
  // 训练模型
  train(config: TrainingConfig): Promise<TrainingResult>;
  
  // 获取学习统计
  getStats(): Promise<LearningStats>;
}
```

### 2. 创建 Capability 适配层

创建 `src/capabilities/RLCapabilityAdapter.ts`，实现 IRLearningCapability 接口，封装现有核心模块。

### 3. 注册到 OpenClaw

创建插件入口，注册 IRLearningCapability：

```typescript
// src/index.ts 或新建 src/plugin.ts
import { definePluginEntry } from "@openclaw/plugin-api";

export default definePluginEntry({
  id: "claw-rl",
  version: "6.1.0",
  capabilities: {
    IRLearningCapability: new RLCapabilityAdapter()
  }
});
```

### 4. 向后兼容

保持现有直接引用接口不变：

```typescript
// 现有接口（保持不变）
import { LearningLoop, RLBridge } from "claw-rl";
```

---

## 验收标准

- [ ] IRLearningCapability 接口定义完成
- [ ] RLCapabilityAdapter 实现完成
- [ ] npm run build 通过
- [ ] npm test 通过（230+ tests）
- [ ] 向后兼容测试通过

---

## 输出文档

完成后请在 `inbox/inbox-results/` 创建回复文档。

---

## 项目位置

`/Users/liantian/workspace/osprojects/claw-rl/`

