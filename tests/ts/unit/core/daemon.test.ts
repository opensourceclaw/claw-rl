/**
 * claw-rl v6.0.0 — RLDaemon unit tests (Batch 1)
 * Migrated from Python test_learning_daemon.py
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { RLDaemon } from "../../../../src/daemon/index.js";

describe("RLDaemon", () => {
  let daemon: RLDaemon;
  let mockLoop: any;

  beforeEach(() => {
    daemon = new RLDaemon({ pollIntervalMs: 100, autoLearn: true });
    mockLoop = {
      processLearning: vi.fn().mockResolvedValue(undefined),
    };
  });

  afterEach(() => {
    daemon.stop();
  });

  it("should start and stop", () => {
    daemon.start(mockLoop);
    expect(daemon.isRunning()).toBe(true);
    daemon.stop();
    expect(daemon.isRunning()).toBe(false);
  });

  it("should process learning on interval", async () => {
    daemon.start(mockLoop);
    await new Promise(r => setTimeout(r, 150));
    daemon.stop();
    expect(mockLoop.processLearning).toHaveBeenCalled();
  });

  it("should handle errors gracefully", () => {
    const errors: Error[] = [];
    daemon.setErrorHandler((err) => errors.push(err));
    const badLoop = { processLearning: () => { throw new Error("test error"); } };
    daemon.start(badLoop);
    daemon.stop();
  });

  it("should not start twice", () => {
    daemon.start(mockLoop);
    daemon.start(mockLoop);
    expect(daemon.isRunning()).toBe(true);
  });

  it("should handle autoLearn disabled", () => {
    const disabled = new RLDaemon({ autoLearn: false, pollIntervalMs: 100 });
    disabled.start(mockLoop);
    expect(disabled.isRunning()).toBe(true);
    disabled.stop();
  });
});
