export interface RuleEffect {
  ruleId: string;
  adoptionCount: number;
  successCount: number;
  failureCount: number;
  adoptionRate: number;
  successRate: number;
  trend: "improving" | "stable" | "declining";
  lastUsedAt: number;
}

interface EvalRecord {
  adopted: boolean;
  success?: boolean;
  timestamp: number;
}

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // 7-day window for trend

export class LearningEffectsTracker {
  private records = new Map<string, EvalRecord[]>();
  private totalEvals = new Map<string, number>();

  recordEvaluation(ruleId: string, adopted: boolean, success?: boolean): void {
    const recs = this.records.get(ruleId) ?? [];
    recs.push({ adopted, success, timestamp: Date.now() });
    this.records.set(ruleId, recs);
    this.totalEvals.set(ruleId, (this.totalEvals.get(ruleId) ?? 0) + 1);
  }

  getEffect(ruleId: string): RuleEffect {
    const recs = this.records.get(ruleId) ?? [];
    const total = this.totalEvals.get(ruleId) ?? 0;
    const adopted = recs.filter(r => r.adopted);
    const adoptionCount = adopted.length;
    const successCount = adopted.filter(r => r.success === true).length;
    const failureCount = adopted.filter(r => r.success === false).length;
    const adoptionRate = total > 0 ? adoptionCount / total : 0;
    const successRate = adoptionCount > 0 ? successCount / adoptionCount : 0;
    const lastUsed = recs.length > 0 ? recs[recs.length - 1].timestamp : 0;

    const now = Date.now();
    const recentWindow = recs.filter(r => r.timestamp > now - WINDOW_MS && r.adopted);
    const olderWindow = recs.filter(r => r.timestamp <= now - WINDOW_MS && r.adopted);
    const recentRate = recentWindow.length > 0 ? recentWindow.filter(r => r.success === true).length / recentWindow.length : 0;
    const olderRate = olderWindow.length > 0 ? olderWindow.filter(r => r.success === true).length / olderWindow.length : recentRate;
    const trend = recentRate > olderRate + 0.05 ? "improving" : recentRate < olderRate - 0.05 ? "declining" : "stable";

    return { ruleId, adoptionCount, successCount, failureCount, adoptionRate: Math.round(adoptionRate * 1000) / 1000, successRate: Math.round(successRate * 1000) / 1000, trend, lastUsedAt: lastUsed };
  }

  getAllEffects(): RuleEffect[] {
    const ids = new Set(this.records.keys());
    return [...ids].map(id => this.getEffect(id));
  }
}
