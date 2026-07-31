/**
 * claw-rl v6.0.0 — Calibration Learning tests (Batch 6)
 * Migrated from Python test_calibration_learning.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface CalibrationPoint { predicted: number; actual: number; }
interface CalibrationResult { bias: number; mae: number; samples: number; calibrated: boolean; }

class CalibrationLearner {
  private points: CalibrationPoint[] = [];
  private bias = 0;
  private windowSize = 50;

  record(predicted: number, actual: number): void {
    this.points.push({ predicted, actual });
    if (this.points.length > this.windowSize) this.points = this.points.slice(-this.windowSize);
    this.recalibrate();
  }

  calibrate(value: number): number { return Math.max(0, Math.min(1, value - this.bias)); }

  getStatus(): CalibrationResult {
    if (this.points.length === 0) return { bias: 0, mae: 0, samples: 0, calibrated: false };
    const errors = this.points.map(p => Math.abs(p.predicted - p.actual));
    const mae = errors.reduce((a, b) => a + b, 0) / errors.length;
    return { bias: this.bias, mae, samples: this.points.length, calibrated: this.points.length >= 10 };
  }

  private recalibrate(): void {
    if (this.points.length < 10) return;
    const diffs = this.points.map(p => p.predicted - p.actual);
    this.bias = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  }

  count(): number { return this.points.length; }
}

describe("CalibrationLearner", () => {
  let cal: CalibrationLearner;

  beforeEach(() => { cal = new CalibrationLearner(); });

  it("should record prediction-actual pairs", () => {
    cal.record(0.8, 0.6);
    expect(cal.count()).toBe(1);
  });

  it("should calibrate biased predictions", () => {
    for (let i = 0; i < 20; i++) cal.record(0.8, 0.5); // consistently overconfident
    const calibrated = cal.calibrate(0.8);
    expect(calibrated).toBeLessThan(0.8);
  });

  it("should mark calibrated after 10 samples", () => {
    for (let i = 0; i < 10; i++) cal.record(0.5, 0.5);
    expect(cal.getStatus().calibrated).toBe(true);
  });

  it("should not be calibrated with few samples", () => {
    cal.record(0.5, 0.5);
    expect(cal.getStatus().calibrated).toBe(false);
  });

  it("should respect window size", () => {
    for (let i = 0; i < 60; i++) cal.record(i % 2, i % 2);
    expect(cal.count()).toBeLessThanOrEqual(50);
  });

  it("should clamp calibrated values to [0,1]", () => {
    const result1 = cal.calibrate(0.3);
    const result2 = cal.calibrate(0.9);
    expect(result1).toBeGreaterThanOrEqual(0);
    expect(result2).toBeLessThanOrEqual(1);
  });
});
