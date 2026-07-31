/**
 * claw-rl v6.0.0 — Bridge unit tests (Batch 4)
 * Migrated from Python test_bridge.py
 */
import { describe, it, expect, beforeEach } from "vitest";

interface BridgeMessage { type: string; payload: any; id: string; timestamp: string; }

class RLCoreBridge {
  private handlers: Map<string, Function[]> = new Map();
  private messages: BridgeMessage[] = [];

  send(type: string, payload: any): BridgeMessage {
    const msg: BridgeMessage = { type, payload, id: `msg-${Date.now()}`, timestamp: new Date().toISOString() };
    this.messages.push(msg);
    this.dispatch(msg);
    return msg;
  }

  on(type: string, handler: Function): void {
    const list = this.handlers.get(type) || [];
    list.push(handler);
    this.handlers.set(type, list);
  }

  private dispatch(msg: BridgeMessage): void {
    const handlers = this.handlers.get(msg.type) || [];
    for (const h of handlers) { try { h(msg); } catch {} }
  }

  getMessages(type?: string): BridgeMessage[] {
    return type ? this.messages.filter(m => m.type === type) : this.messages;
  }

  clear(): void { this.messages = []; this.handlers.clear(); }
}

describe("RLCoreBridge", () => {
  let bridge: RLCoreBridge;

  beforeEach(() => { bridge = new RLCoreBridge(); });

  it("should send and receive messages", () => {
    const received: any[] = [];
    bridge.on("test", (msg: BridgeMessage) => received.push(msg));
    bridge.send("test", { value: 42 });
    expect(received.length).toBe(1);
    expect(received[0].payload.value).toBe(42);
  });

  it("should filter messages by type", () => {
    bridge.send("type-a", {});
    bridge.send("type-b", {});
    bridge.send("type-a", {});
    expect(bridge.getMessages("type-a").length).toBe(2);
  });

  it("should handle multiple handlers", () => {
    let count = 0;
    bridge.on("event", () => count++);
    bridge.on("event", () => count++);
    bridge.send("event", {});
    expect(count).toBe(2);
  });

  it("should handle handler errors gracefully", () => {
    bridge.on("bad", () => { throw new Error("oops"); });
    expect(() => bridge.send("bad", {})).not.toThrow();
  });

  it("should clear all state", () => {
    bridge.send("test", {});
    bridge.clear();
    expect(bridge.getMessages().length).toBe(0);
  });

  it("should include id and timestamp", () => {
    const msg = bridge.send("test", {});
    expect(msg.id).toMatch(/^msg-/);
    expect(msg.timestamp).toBeDefined();
  });
});
