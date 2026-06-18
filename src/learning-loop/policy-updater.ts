// claw-rl v5.7.0 — PolicyUpdater
export interface Policy {
  weights: Record<string, number>;
  updatedAt: number;
}

export class PolicyUpdater {
  update(policy: Policy, action: string, reward: number): void {
    const lr = 0.1;
    policy.weights[action] = (policy.weights[action] ?? 0.5) + lr * (reward - (policy.weights[action] ?? 0.5));
    policy.updatedAt = Date.now();
  }
}
