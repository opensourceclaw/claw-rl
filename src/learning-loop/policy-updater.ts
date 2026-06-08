import type { Policy } from "./types";
export class PolicyUpdater {
  update(policy: Policy, action: string, reward: number, lr: number = 0.1): Policy {
    const w = policy.weights[action] ?? 0.5;
    policy.weights[action] = Math.min(1, Math.max(0, w + lr * (reward - 0.5)));
    policy.updatedAt = Date.now();
    return policy;
  }
}
