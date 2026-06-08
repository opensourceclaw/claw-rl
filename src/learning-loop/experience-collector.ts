import type { Experience } from "./types";
export class ExperienceCollector {
  private experiences: Experience[] = [];
  collect(task: string, action: string, reward: number): Experience {
    const e: Experience = { id: `exp-${Date.now()}`, task, action, reward, timestamp: Date.now() };
    this.experiences.push(e); return e;
  }
  getAll(): Experience[] { return [...this.experiences]; }
  getByTask(task: string): Experience[] { return this.experiences.filter(e => e.task === task); }
}
