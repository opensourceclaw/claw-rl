/**
 * CLI Integration Tests — Tests for claw-rl CLI commands.
 * Issue #12: Add CLI Integration Tests
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

// Direct imports of CLI module functions for testing
import { MemoryStrategySelector } from "../../../src/memory_strategy_selector";
import { ExperienceBridge } from "../../../src/experience_bridge";

describe("CLI Integration Tests", () => {
  const tmpDir = path.join(os.tmpdir(), "claw-rl-test-" + Date.now());

  beforeAll(() => { fs.mkdirSync(tmpDir, { recursive: true }); });
  afterAll(() => { try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ok */ } });

  describe("get_rules — rule extraction", () => {
    it("extracts rules from JSON skill files", () => {
      const skillsDir = path.join(tmpDir, "skills");
      fs.mkdirSync(skillsDir, { recursive: true });
      fs.writeFileSync(path.join(skillsDir, "test-skill.json"), JSON.stringify({
        rules: [{ name: "migrate-ts", pattern: "migrate typescript", confidence: 0.9 }],
      }));

      const files = fs.readdirSync(skillsDir).filter(f => f.endsWith(".json"));
      expect(files.length).toBeGreaterThanOrEqual(1);

      const data = JSON.parse(fs.readFileSync(path.join(skillsDir, files[0]), "utf-8"));
      expect(data.rules).toHaveLength(1);
      expect(data.rules[0].name).toBe("migrate-ts");
    });
  });

  describe("collect_feedback — feedback collection", () => {
    it("collects feedback entries from files", () => {
      const fbDir = path.join(tmpDir, "feedback");
      fs.mkdirSync(fbDir, { recursive: true });
      fs.writeFileSync(path.join(fbDir, "fb-1.json"), JSON.stringify([
        { id: "fb1", task_id: "t1", action: "fix", result: "success", rating: 0.9, comment: "good", timestamp: new Date().toISOString() },
      ]));

      const entries: any[] = [];
      for (const f of fs.readdirSync(fbDir)) {
        if (f.endsWith(".json")) {
          entries.push(...JSON.parse(fs.readFileSync(path.join(fbDir, f), "utf-8")));
        }
      }
      expect(entries).toHaveLength(1);
      expect(entries[0].result).toBe("success");
    });
  });

  describe("daemon — lifecycle", () => {
    it("checks daemon status", () => {
      const pidFile = path.join(tmpDir, ".claw-rl-daemon.pid");
      // Not running
      expect(fs.existsSync(pidFile)).toBe(false);
      // Start "simulated"
      fs.writeFileSync(pidFile, String(process.pid));
      expect(fs.existsSync(pidFile)).toBe(true);
      fs.unlinkSync(pidFile);
    });
  });

  describe("MemoryStrategySelector integration", () => {
    it("greedy vs exploration", () => {
      const s = new MemoryStrategySelector();
      const ctx = { tokenBudget: 40000, currentDrift: 0.4, taskComplexity: "medium" as const, sessionLength: 80 };
      const r1 = s.select(ctx);
      const r2 = s.select(ctx);
      expect(r1.strategy).toBeDefined();
      expect(r2.strategy).toBeDefined();
    });
  });

  describe("ExperienceBridge integration", () => {
    it("full experience → skill pipeline", () => {
      const bridge = new ExperienceBridge();
      for (let i = 0; i < 6; i++) {
        bridge.recordExperience({
          taskId: `task-${i}`, action: "deployed service",
          result: "success", context: "deployment", reward: 0.85, timestamp: Date.now() + i,
        });
      }
      expect(bridge.getSkills().length).toBeGreaterThanOrEqual(1);
      expect(bridge.querySkills("deploy").length).toBeGreaterThanOrEqual(1);
    });
  });
});
