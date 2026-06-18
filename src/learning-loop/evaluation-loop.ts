// claw-rl v5.7.0 — EvaluationLoop
import { PolicyUpdater, type Policy } from "./policy-updater";

export class EvaluationLoop {
  private updater = new PolicyUpdater();

  run(policy: Policy, rounds: number): Policy {
    const actions = ["explore", "exploit", "observe"];
    for (let i = 0; i < rounds; i++) {
      const action = actions[i % actions.length];
      this.updater.update(policy, action, 0.5 + Math.random() * 0.5);
    }
    return policy;
  }
}
