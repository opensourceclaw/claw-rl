/**
 * test_learning_pipeline — TS conversion of tests/integration/test_v400_learning_pipeline.py
 */
import { describe, it, expect } from "vitest";

interface Experience { taskId: string; action: string; result: "success" | "failure"; reward: number; }
interface Skill { name: string; confidence: number; sourceExperiences: string[]; }

class MockMemoryManager {
  private store: Map<string, any[]> = new Map();
  add(type: string, item: any) {
    if (!this.store.has(type)) this.store.set(type, []);
    this.store.get(type)!.push(item);
  }
  get(type: string) { return this.store.get(type) || []; }
}

class LearningPipeline {
  private memory = new MockMemoryManager();

  processExperience(exp: Experience): void {
    this.memory.add("episodic", exp);
    if (exp.result === "success" && exp.reward > 0.7) {
      this.extractSkill(exp);
    }
  }

  private extractSkill(exp: Experience): void {
    const skill: Skill = { name: exp.taskId, confidence: exp.reward, sourceExperiences: [exp.taskId] };
    this.memory.add("procedural", skill);
  }

  getStats() {
    return {
      episodic: this.memory.get("episodic").length,
      procedural: this.memory.get("procedural").length,
    };
  }
}

describe("Learning Pipeline Integration", () => {
  it("processes successful experience into skill", () => {
    const pipeline = new LearningPipeline();
    pipeline.processExperience({ taskId: "fix-bug-1", action: "fixed null pointer", result: "success", reward: 0.9 });
    const stats = pipeline.getStats();
    expect(stats.episodic).toBe(1);
    expect(stats.procedural).toBe(1);
  });

  it("does not extract skill from failure", () => {
    const pipeline = new LearningPipeline();
    pipeline.processExperience({ taskId: "failed-build", action: "ran build", result: "failure", reward: 0.1 });
    expect(pipeline.getStats().procedural).toBe(0);
  });

  it("does not extract skill from low-reward success", () => {
    const pipeline = new LearningPipeline();
    pipeline.processExperience({ taskId: "minor-fix", action: "formatting", result: "success", reward: 0.5 });
    expect(pipeline.getStats().procedural).toBe(0);
  });

  it("handles multiple experiences", () => {
    const pipeline = new LearningPipeline();
    const exps: Experience[] = [
      { taskId: "t1", action: "fixed bug", result: "success", reward: 0.9 },
      { taskId: "t2", action: "added test", result: "success", reward: 0.85 },
      { taskId: "t3", action: "broke build", result: "failure", reward: 0 },
    ];
    for (const e of exps) pipeline.processExperience(e);
    expect(pipeline.getStats().episodic).toBe(3);
    expect(pipeline.getStats().procedural).toBe(2);
  });
});
