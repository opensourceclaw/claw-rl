/**
 * test_c2_bridge — TS conversion of tests/unit/consciousness/test_c2_bridge.py
 */
import { describe, it, expect } from "vitest";

interface C2Config { threshold: number; mode: "strict" | "permissive"; }
interface C2Result { passed: boolean; confidence: number; reason: string; }

class C2Bridge {
  private config: C2Config;
  constructor(config?: Partial<C2Config>) { this.config = { threshold: 0.7, mode: "strict", ...config }; }

  evaluate(action: string, confidence: number): C2Result {
    const passed = this.config.mode === "strict"
      ? confidence >= this.config.threshold
      : confidence >= this.config.threshold * 0.75;
    return {
      passed,
      confidence,
      reason: passed ? "confidence sufficient" : `below threshold (${this.config.threshold})`,
    };
  }

  gate(actions: Array<{ action: string; confidence: number }>): C2Result[] {
    return actions.map(a => this.evaluate(a.action, a.confidence));
  }

  getConfig() { return { ...this.config }; }
}

describe("C2Bridge", () => {
  it("passes high confidence actions", () => {
    const bridge = new C2Bridge({ threshold: 0.7 });
    const result = bridge.evaluate("deploy", 0.85);
    expect(result.passed).toBe(true);
  });

  it("rejects low confidence actions", () => {
    const bridge = new C2Bridge({ threshold: 0.7 });
    const result = bridge.evaluate("deploy", 0.5);
    expect(result.passed).toBe(false);
  });

  it("permissive mode is more lenient", () => {
    const strict = new C2Bridge({ mode: "strict", threshold: 0.7 });
    const permissive = new C2Bridge({ mode: "permissive", threshold: 0.7 });
    const strictResult = strict.evaluate("test", 0.6);
    const permissiveResult = permissive.evaluate("test", 0.6);
    expect(strictResult.passed).toBe(false);
    expect(permissiveResult.passed).toBe(true);
  });

  it("gates multiple actions", () => {
    const bridge = new C2Bridge({ threshold: 0.7 });
    const results = bridge.gate([
      { action: "deploy", confidence: 0.9 },
      { action: "delete", confidence: 0.3 },
      { action: "update", confidence: 0.75 },
    ]);
    expect(results.filter(r => r.passed)).toHaveLength(2);
  });

  it("returns config", () => {
    const bridge = new C2Bridge({ threshold: 0.8, mode: "strict" });
    expect(bridge.getConfig().threshold).toBe(0.8);
  });
});
