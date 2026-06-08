import { ExperienceCollector } from "./experience-collector";
import { PolicyUpdater } from "./policy-updater";
import type { Policy } from "./types";
export class EvaluationLoop {
  private collector = new ExperienceCollector();
  private updater = new PolicyUpdater();
  run(policy: Policy, rounds: number = 3): Policy {
    for (let i = 0; i < rounds; i++) {
      const action = `action-${i}`;
      const reward = Math.random();
      this.collector.collect(`round-${i}`, action, reward);
      this.updater.update(policy, action, reward);
    }
    return policy;
  }
}
