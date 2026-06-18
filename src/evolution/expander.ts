// claw-rl v5.7.0 — CapabilityExpander
import type { ContinualSystem } from "../continual";

export interface CapabilityGap {
  domain: string;
  gapType: "insufficient_samples" | "unknown_domain" | "low_performance";
  priority: "low" | "medium" | "high";
  potentialGain: number;
}

export interface ExpansionProposal {
  domain: string;
  priority: string;
  estimatedDifficulty: number;
  gapType: string;
}

export class CapabilityExpander {
  constructor(
    private muse?: { evaluate: (d: string) => { estimate: { successRate: number; sampleCount: number; confidence: number }; boundary: { withinBoundary: boolean; domain: string; gapType: string; gapDetails: string; recommendation: string } } } | null,
    private cs?: ContinualSystem,
  ) {}

  scanGaps(domains: string[]): CapabilityGap[] {
    const gaps: CapabilityGap[] = [];

    if (this.muse) {
      for (const domain of domains) {
        const result = this.muse.evaluate(domain);
        if (!result.boundary.withinBoundary) {
          gaps.push({
            domain,
            gapType: result.boundary.gapType as CapabilityGap["gapType"],
            priority: "high",
            potentialGain: Math.round((1 - result.estimate.successRate) * 100) / 100,
          });
        }
      }
      return gaps;
    }

    for (const domain of domains) {
      const domainTasks = this.cs ? this.cs.learner.getTasksByDomain?.(domain) ?? [] : [];
      const taskCount = domainTasks.length;
      if (taskCount < 5) {
        gaps.push({
          domain,
          gapType: taskCount === 0 ? "unknown_domain" : "insufficient_samples",
          priority: "high",
          potentialGain: 0.8,
        });
      }
    }
    return gaps;
  }

  proposeExpansion(gaps: CapabilityGap[]): ExpansionProposal[] {
    return gaps.map((g) => ({
      domain: g.domain,
      priority: g.priority,
      estimatedDifficulty: g.gapType === "unknown_domain" ? 0.4 : 0.2,
      gapType: g.gapType,
    }));
  }

  findCompoundGaps(domains: string[]): CapabilityGap[] {
    return this.scanGaps(domains).filter((g) => g.priority === "high");
  }
}
