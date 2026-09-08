// claw-rl v5.7.0 — PolicyUpdater（v6.6.0 T2 增 applyAttribution）
import type { AttributionRecord } from "../feedback/retro_attribution.js";

export interface Policy {
  weights: Record<string, number>;
  updatedAt: number;
}

export class PolicyUpdater {
  /** 与 update() 同款学习率 */
  private readonly lr = 0.1;

  /** 既有多步即时更新（v5.7.0，不动） */
  update(policy: Policy, action: string, reward: number): void {
    policy.weights[action] = (policy.weights[action] ?? 0.5) + this.lr * (reward - (policy.weights[action] ?? 0.5));
    policy.updatedAt = Date.now();
  }

  /**
   * v6.6.0（T2）— 回归惩罚折算：penalty 为负 reward，delta 规则与 update() 同款
   * （w += lr·(target − w)，target = penalty 负值 → 权重下行逼近惩罚带）。
   *
   * 与 update() 的差异（裁决 #6 批准）：带 Math.max(0, ·) 保底不穿 0。理由：
   * applyAttribution 是新方法无存量依赖，不必与 update() 的历史行为（无保底裸
   * delta）绑定；负权重语义在现状策略中未定义，保底 = 默认策略 0.5 之下的衰减下限。
   *
   * 幂等（同 eventId 只折算一次）由调用方保证——本方法不查重、不删记录
   * （store 为事实源，可审计）。返回实际折算次数。
   */
  applyAttribution(policy: Policy, records: AttributionRecord[]): number {
    let applied = 0;
    for (const rec of records) {
      const action = rec.upstreamAction ?? rec.upstreamNodeId; // 决策点标识
      if (!action) continue;
      const weight = policy.weights[action] ?? 0.5;
      policy.weights[action] = Math.max(0, weight + this.lr * (rec.penalty - weight));
      policy.updatedAt = Date.now();
      applied++;
    }
    return applied;
  }
}
