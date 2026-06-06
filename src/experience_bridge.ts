/**
 * ExperienceBridge — Bridge claw-rl learning to claw-mem Procedural Memory.
 *
 * Stores successful experiences as reusable skills in claw-mem's
 * Procedural Memory, enabling cross-session learning.
 *
 * Uses the three-tier memory:
 * - Episodic: raw experience records
 * - Semantic: extracted patterns and rules
 * - Procedural: learned skills and workflows
 *
 * v1.0.0 — Initial implementation for three-project coordination.
 */

export interface ExperienceRecord {
  taskId: string;
  action: string;
  result: "success" | "failure";
  context: string;
  reward: number;
  timestamp: number;
  metadata?: Record<string, string>;
}

export interface SkillExtraction {
  name: string;
  description: string;
  trigger: string;
  steps: string[];
  confidence: number;
  sourceExperiences: string[];
}

export interface BridgeStats {
  experiencesStored: number;
  skillsExtracted: number;
  lastExtraction: number;
  successRate: number;
}

export class ExperienceBridge {
  private experiences: ExperienceRecord[] = [];
  private skills: SkillExtraction[] = [];
  private stats: BridgeStats = {
    experiencesStored: 0,
    skillsExtracted: 0,
    lastExtraction: 0,
    successRate: 0,
  };
  private extractionThreshold = 5; // Experiences before skill extraction
  private minConfidence = 0.7;
  private memoryManager: any = null;

  /** Connect to claw-mem MemoryManager for persistent storage. */
  connect(memoryManager: any): void {
    this.memoryManager = memoryManager;
  }

  /** Record an experience and attempt skill extraction. */
  recordExperience(record: ExperienceRecord): void {
    this.experiences.push({
      ...record,
      timestamp: record.timestamp || Date.now(),
      metadata: record.metadata || {},
    });

    this.stats.experiencesStored++;
    this.updateSuccessRate();

    // Store in claw-mem episodic memory if connected
    if (this.memoryManager) {
      try {
        this.memoryManager.store(
          `[Experience] ${record.taskId}: ${record.action} → ${record.result} (reward: ${record.reward})`,
          "episodic",
          [record.result, record.taskId],
          { reward: String(record.reward), timestamp: String(record.timestamp) },
        );
      } catch { /* best effort */ }
    }

    // Check if we have enough experiences to extract skills
    const newSinceLast = this.experiences.filter(
      (e) => e.timestamp > this.stats.lastExtraction,
    );
    if (newSinceLast.length >= this.extractionThreshold) {
      this.extractSkills(newSinceLast);
    }
  }

  /** Extract procedural skills from successful experiences. */
  private extractSkills(recentExperiences: ExperienceRecord[]): void {
    const successes = recentExperiences.filter((e) => e.result === "success" && e.reward > 0.5);
    if (successes.length < 2) return;

    // Group by task pattern
    const groups = this.groupByPattern(successes);

    for (const [pattern, exps] of Object.entries(groups)) {
      if (exps.length < 2) continue;

      const avgReward = exps.reduce((s, e) => s + e.reward, 0) / exps.length;
      const confidence = Math.min(1, avgReward);
      if (confidence < this.minConfidence) continue;

      const skill: SkillExtraction = {
        name: pattern,
        description: `Learned from ${exps.length} successful experiences`,
        trigger: exps[0].context.split(".")[0] || pattern,
        steps: exps.map((e) => e.action),
        confidence,
        sourceExperiences: exps.map((e) => e.taskId),
      };

      this.skills.push(skill);
      this.stats.skillsExtracted++;

      // Store in claw-mem procedural memory if connected
      if (this.memoryManager) {
        try {
          this.memoryManager.store(
            `[Skill] ${skill.name}: ${skill.description} (confidence: ${confidence.toFixed(2)})`,
            "procedural",
            ["skill", pattern],
            { confidence: String(confidence), steps: skill.steps.join(", ") },
          );
        } catch { /* best effort */ }
      }
    }

    this.stats.lastExtraction = Date.now();
  }

  private groupByPattern(experiences: ExperienceRecord[]): Record<string, ExperienceRecord[]> {
    const groups: Record<string, ExperienceRecord[]> = {};
    for (const exp of experiences) {
      const key = this.extractPattern(exp);
      if (!groups[key]) groups[key] = [];
      groups[key].push(exp);
    }
    return groups;
  }

  private extractPattern(exp: ExperienceRecord): string {
    // Extract the core action verb as the pattern
    const actionParts = exp.action.split(/\s+/);
    if (actionParts.length >= 2) {
      return `${actionParts[0]}_${actionParts[1]}`.toLowerCase();
    }
    return exp.action.toLowerCase().slice(0, 30);
  }

  private updateSuccessRate(): void {
    if (this.experiences.length === 0) return;
    const successes = this.experiences.filter((e) => e.result === "success").length;
    this.stats.successRate = successes / this.experiences.length;
  }

  /** Get all extracted skills. */
  getSkills(): SkillExtraction[] {
    return [...this.skills];
  }

  /** Query skills by pattern keyword. */
  querySkills(keyword: string): SkillExtraction[] {
    const kw = keyword.toLowerCase();
    return this.skills.filter(
      (s) =>
        s.name.toLowerCase().includes(kw) ||
        s.description.toLowerCase().includes(kw) ||
        s.trigger.toLowerCase().includes(kw),
    );
  }

  /** Get experiences filtered by result type. */
  getExperiences(result?: "success" | "failure"): ExperienceRecord[] {
    if (!result) return [...this.experiences];
    return this.experiences.filter((e) => e.result === result);
  }

  getStats(): BridgeStats {
    return { ...this.stats };
  }

  reset(): void {
    this.experiences = [];
    this.skills = [];
    this.stats = {
      experiencesStored: 0,
      skillsExtracted: 0,
      lastExtraction: 0,
      successRate: 0,
    };
  }
}
