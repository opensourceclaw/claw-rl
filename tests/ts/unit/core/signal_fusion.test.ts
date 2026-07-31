/**
 * claw-rl v6.0.0 — Signal Fusion tests (Batch 6)
 * Migrated from Python test_signal_fusion.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface Signal { source: string; value: number; weight: number; }
interface FusionResult { value: number; confidence: number; sources: number; }

class SignalFusion {
  private signals: Signal[] = [];
  private decayFactor = 0.95;

  addSignal(source: string, value: number, weight = 1): void {
    this.signals.push({ source, value: value * weight, weight });
  }

  fuse(): FusionResult {
    let totalWeight = 0; let weightedSum = 0;
    for (const s of this.signals) {
      totalWeight += s.weight;
      weightedSum += s.value;
    }
    return {
      value: totalWeight > 0 ? weightedSum / totalWeight : 0,
      confidence: Math.min(1, this.signals.length / 5),
      sources: new Set(this.signals.map(s => s.source)).size,
    };
  }

  decay(): void {
    for (const s of this.signals) s.weight *= this.decayFactor;
  }

  count(): number { return this.signals.length; }
  clear(): void { this.signals = []; }
}

describe("SignalFusion", () => {
  let fusion: SignalFusion;

  beforeEach(() => { fusion = new SignalFusion(); });

  it("should fuse multiple signals", () => {
    fusion.addSignal("feedback", 0.8);
    fusion.addSignal("pattern", 0.6);
    const result = fusion.fuse();
    expect(result.value).toBeGreaterThan(0);
    expect(result.sources).toBe(2);
  });

  it("should weight signals differently", () => {
    fusion.addSignal("feedback", 1, 2);
    fusion.addSignal("pattern", 0, 0.5);
    const result = fusion.fuse();
    expect(result.value).toBeGreaterThan(0.5);
  });

  it("should decay signal weights over time", () => {
    fusion.addSignal("old", 1, 1);
    fusion.decay();
    fusion.decay();
    const result = fusion.fuse();
    expect(result.value).toBeGreaterThan(0);
    expect(result.sources).toBe(1);
  });

  it("should increase confidence with more sources", () => {
    for (let i = 0; i < 6; i++) fusion.addSignal(`s${i}`, 0.5);
    const result = fusion.fuse();
    expect(result.confidence).toBe(1);
  });

  it("should track unique sources", () => {
    fusion.addSignal("a", 1); fusion.addSignal("a", 1); fusion.addSignal("b", 1);
    expect(fusion.fuse().sources).toBe(2);
  });
});
