// claw-rl v5.7.0 — ExperienceCollector
export interface ExperienceEntry {
  taskId: string;
  action: string;
  reward: number;
  timestamp: number;
}

export class ExperienceCollector {
  private experiences: ExperienceEntry[] = [];

  collect(taskId: string, action: string, reward: number): void {
    this.experiences.push({ taskId, action, reward, timestamp: Date.now() });
  }

  getByTask(taskId: string): ExperienceEntry[] {
    return this.experiences.filter((e) => e.taskId === taskId);
  }

  getAll(): ExperienceEntry[] {
    return [...this.experiences];
  }
}
