import { describe, it, expect } from "vitest";
import { MemoryBridge } from "../src/core/memory_bridge";
import { LearningDaemon } from "../src/core/learning_daemon";

describe("MemoryBridge", () => {
  it("syncs experiences", async () => {
    const bridge = new MemoryBridge({ enabled: true });
    const r = await bridge.sync([{ id: "1", content: "test", reward: 0.5 }]);
    expect(r.synced).toBe(1);
  });

  it("skips when disabled", async () => {
    const bridge = new MemoryBridge({ enabled: false });
    const r = await bridge.sync([{ id: "1", content: "test", reward: 0.5 }]);
    expect(r.synced).toBe(0);
  });
});

describe("LearningDaemon", () => {
  it("starts and stops", async () => {
    const dm = new LearningDaemon(1);
    let ran = false;
    dm.start(async () => { ran = true; });
    await new Promise((r) => setTimeout(r, 100));
    dm.stop();
    expect(ran).toBe(true);
  }, 2000);
});
