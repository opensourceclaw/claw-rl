// claw-rl v5.7.0 — CapabilityExpander
// Identifies capability gaps via MUSE and proposes new learning targets.

import type { ContinualSystem } from "../continual";

export interface CapabilityGap {
  domain: string;
  gapType: "insufficient_samples" | "low_success_rate" | "unknown_domain";
  currentSuccessRate: number;
  potentialGain: number;
  priority: "low" | "medium" | "high";
  suggestedTaskType: string;
  reason: string;
}

export interface ExpansionProposal {
  taskId: string;
  domain: string;
  taskType: "domain_expertise" | "skill_acquisition";
  priority: "low" | "medium" | "high";
  rationale: string;
  estimatedDifficulty: number;
}

export class CapabilityExpander {
  constructor(
    private muse?: any,
    private continualSystem?: ContinualSystem,
    private storagePath = "evolution_data"
  ) {}

  scanGaps(domains: string[]): CapabilityGap[] {
    const gaps: CapabilityGap[] = [];

    for (const domain of domains) {
      let estimate: { successRate: number; sampleCount: number; confidence: number } | null = null;

      if (this.muse && typeof this.muse.evaluate === "function") {
        const result = this.muse.evaluate(domain);
        estimate = result.estimate;
        const boundary = result.boundary;
        if (!boundary.withinBoundary) {
          gaps.push({
            domain,
            gapType: boundary.gapType as any,
            currentSuccessRate: estimate?.successRate ?? 0,
            potentialGain: 1.0 - (estimate?.successRate ?? 0),
            priority: estimate?.sampleCount === 0 ? "high" : "medium",
            suggestedTaskType: "domain_expertise",
            reason: boundary.gapDetails ?? `Gap in ${domain}`,
          });
        }
      } else {
        const tasks = this.continualSystem?.learner.getTasksByDomain(domain) ?? [];
        if (tasks.length < 5) {
          gaps.push({
            domain,
            gapType: "insufficient_samples",
            currentSuccessRate:
              tasks.length > 0
                ? tasks.reduce((s, t) => s + t.successRate, 0) / tasks.length
                : 0,
            potentialGain: 0.5,
            priority: tasks.length < 3 ? "high" : "medium",
            suggestedTaskType: "domain_expertise",
            reason: `Only ${tasks.length} tasks for domain '${domain}' (minimum 5 recommended)`,
          });
        }
      }
    }

    return gaps.sort((a, b) => b.potentialGain - a.potentialGain);
  }

  proposeExpansion(gaps: CapabilityGap[]): ExpansionProposal[] {
    return gaps.map((gap, i) => ({
      taskId: `expand_${gap.domain}_${Date.now()}_${i}`,
      domain: gap.domain,
      taskType: "domain_expertise" as const,
      priority: gap.priority,
      rationale: `${gap.reason} (potential gain: ${(gap.potentialGain * 100).toFixed(0)}%)`,
      estimatedDifficulty: gap.gapType === "unknown_domain" ? 0.8 : 0.4,
    }));
  }

  findCompoundGaps(domains: string[]): CapabilityGap[] {
    const allGaps = this.scanGaps(domains);
    return allGaps.filter((g) => g.priority === "high");
  }
}
