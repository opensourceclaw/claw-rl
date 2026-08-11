/**
 * claw-rl v6.2.0 — SignalDeriver unit tests
 */
import { describe, it, expect, beforeEach } from "vitest";
import { SignalDeriver, DEFAULT_EFFICIENCY_BASELINE_MS } from "../../../../src/reward/SignalDeriver.js";
import type { TaskOutcome } from "../../../../src/feedback/types.js";

/** Baseline duration gives efficiency 0 (no bonus); mirror the real signal. */
const BASELINE = DEFAULT_EFFICIENCY_BASELINE_MS;

function outcome(partial: Partial<TaskOutcome> = {}): TaskOutcome {
  return { taskId: "t", success: true, durationMs: BASELINE, ...partial };
}

describe("SignalDeriver", () => {
  let deriver: SignalDeriver;

  beforeEach(() => { deriver = new SignalDeriver(); });

  it("derives +1.0 for a successful task at baseline", () => {
    expect(deriver.derive(outcome())).toBe(1.0);
  });

  it("derives -0.5 for a failed task (no efficiency bonus)", () => {
    expect(deriver.derive(outcome({ success: false }))).toBe(-0.5);
  });

  it("derives -0.3 for a timed-out task", () => {
    expect(deriver.derive(outcome({ success: false, timedOut: true }))).toBe(-0.3);
  });

  it("adds an efficiency bonus for faster-than-baseline success", () => {
    const fast = deriver.derive(outcome({ durationMs: BASELINE / 2 }));
    expect(fast).toBe(1.25); // 1.0 + 0.5*0.5
    expect(fast).toBeGreaterThan(1.0);
    expect(fast).toBeLessThanOrEqual(1.5);
  });

  it("floors derived reward at -1 even with extreme failure mapping", () => {
    const d = new SignalDeriver({ failure: -2.0 });
    expect(d.derive(outcome({ success: false }))).toBe(-1);
  });

  it("computes efficiency factor between 0 and 1", () => {
    expect(deriver.efficiency(outcome({ durationMs: BASELINE }))).toBe(0);
    expect(deriver.efficiency(outcome({ durationMs: BASELINE / 2 }))).toBe(0.5);
    expect(deriver.efficiency(outcome({ durationMs: BASELINE * 2 }))).toBe(0);
    expect(deriver.efficiency(outcome({ durationMs: 0 }))).toBe(1);
  });

  it("produces structured signals from a task outcome", () => {
    const s = deriver.signals(outcome({ durationMs: BASELINE / 2 }));
    expect(s).toEqual({ success: true, durationMs: BASELINE / 2, efficiency: 0.5 });
  });

  it("honors custom reward mapping values", () => {
    const d = new SignalDeriver({ success: 2.0, failure: -1.0, timeout: -1.0 });
    expect(d.derive(outcome({ durationMs: BASELINE }))).toBe(2.0);
    expect(d.derive(outcome({ success: false }))).toBe(-1.0);
  });

  it("returns the effective mapping config", () => {
    const cfg = deriver.mappingConfig;
    expect(cfg.success).toBe(1.0);
    expect(cfg.efficiencyMaxBonus).toBe(0.5);
  });
});
