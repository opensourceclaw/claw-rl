/** claw-rl PRM (Process Reward Model) — TS migration */
export interface PRMState {
  step: number;
  action: string;
  observation: string;
  reward: number;
}

export interface PRMResult {
  totalReward: number;
  steps: PRMState[];
  discountFactor: number;
  finalVerdict: "good" | "neutral" | "bad";
}

export class ProcessRewardModel {
  constructor(private discountFactor = 0.9) {}

  /** Evaluate a sequence of steps with process rewards */
  evaluate(steps: Array<{ action: string; observation: string; immediateReward?: number }>): PRMResult {
    const states: PRMState[] = [];
    let cumulativeReward = 0;

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const immediate = step.immediateReward ?? this.estimateStepReward(step);
      const discounted = immediate * Math.pow(this.discountFactor, i);
      cumulativeReward += discounted;

      states.push({
        step: i + 1,
        action: step.action,
        observation: step.observation,
        reward: Math.round(discounted * 100) / 100,
      });
    }

    let verdict: PRMResult["finalVerdict"] = "neutral";
    if (cumulativeReward > 1) verdict = "good";
    else if (cumulativeReward < -1) verdict = "bad";

    return {
      totalReward: Math.round(cumulativeReward * 100) / 100,
      steps: states,
      discountFactor: this.discountFactor,
      finalVerdict: verdict,
    };
  }

  private estimateStepReward(step: { action: string; observation: string }): number {
    const lower = step.observation.toLowerCase();
    if (lower.includes("success") || lower.includes("passed")) return 1;
    if (lower.includes("error") || lower.includes("failed")) return -1;
    return 0;
  }
}
