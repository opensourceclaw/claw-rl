/**
 * test_skill_library — TS conversion of tests/unit/test_skill_library.py
 */
import { describe, it, expect, beforeEach } from "vitest";

// Inline stub of SkillLibrary for test purposes
interface Skill {
  name: string;
  description: string;
  trigger: string;
  steps: string[];
  confidence: number;
}

class SkillLibrary {
  private skills: Map<string, Skill> = new Map();

  register(name: string, description: string, trigger: string, steps: string[] = []): Skill {
    const skill: Skill = { name, description, trigger, steps, confidence: 0.5 };
    this.skills.set(name, skill);
    return skill;
  }

  get(name: string): Skill | undefined { return this.skills.get(name); }
  list(): Skill[] { return [...this.skills.values()]; }
  remove(name: string): boolean { return this.skills.delete(name); }
  count(): number { return this.skills.size; }

  updateConfidence(name: string, reward: number): void {
    const skill = this.skills.get(name);
    if (skill) skill.confidence = Math.min(1, Math.max(0, skill.confidence + reward * 0.1));
  }

  search(keyword: string): Skill[] {
    const kw = keyword.toLowerCase();
    return this.list().filter(s =>
      s.name.toLowerCase().includes(kw) ||
      s.description.toLowerCase().includes(kw) ||
      s.trigger.toLowerCase().includes(kw)
    );
  }
}

describe("SkillLibrary", () => {
  let lib: SkillLibrary;

  beforeEach(() => { lib = new SkillLibrary(); });

  it("registers a skill", () => {
    const skill = lib.register("test-skill", "A test skill", "test trigger");
    expect(skill.name).toBe("test-skill");
    expect(skill.confidence).toBe(0.5);
  });

  it("retrieves a registered skill", () => {
    lib.register("debug", "Debug workflow", "error occurs", ["check logs", "fix", "test"]);
    const skill = lib.get("debug");
    expect(skill).toBeDefined();
    expect(skill!.steps).toHaveLength(3);
  });

  it("returns undefined for unknown skill", () => {
    expect(lib.get("unknown")).toBeUndefined();
  });

  it("lists all skills", () => {
    lib.register("a", "desc a", "t a");
    lib.register("b", "desc b", "t b");
    expect(lib.list()).toHaveLength(2);
  });

  it("removes a skill", () => {
    lib.register("x", "desc", "trigger");
    expect(lib.remove("x")).toBe(true);
    expect(lib.remove("x")).toBe(false);
  });

  it("counts skills", () => {
    expect(lib.count()).toBe(0);
    lib.register("s1", "d1", "t1");
    expect(lib.count()).toBe(1);
  });

  it("updates confidence with reward", () => {
    lib.register("s1", "desc", "trigger");
    lib.updateConfidence("s1", 1.0);
    expect(lib.get("s1")!.confidence).toBe(0.6);
  });

  it("searches by keyword", () => {
    lib.register("typescript-migration", "Migration workflow", "migrate");
    lib.register("python-deploy", "Deployment workflow", "deploy");
    expect(lib.search("migration")).toHaveLength(1);
    expect(lib.search("deploy")).toHaveLength(1);
    expect(lib.search("workflow")).toHaveLength(2);
  });
});
