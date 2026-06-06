/**
 * track_openclaw — Track OpenClaw agent interactions for RL training.
 * TS migration of scripts/track_openclaw.py
 */
import * as fs from "fs";
import * as path from "path";

interface TrackingEvent {
  sessionId: string;
  agentId: string;
  action: string;
  result: string;
  reward: number;
  timestamp: string;
  metadata: Record<string, string>;
}

class OpenClawTracker {
  private events: TrackingEvent[] = [];
  private dataDir: string;

  constructor(dataDir?: string) {
    this.dataDir = dataDir || path.join(process.cwd(), "data", "tracking");
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  trackEvent(event: Omit<TrackingEvent, "timestamp">): void {
    const record: TrackingEvent = { ...event, timestamp: new Date().toISOString() };
    this.events.push(record);
    if (this.events.length >= 10) this.flush();
  }

  flush(): void {
    if (this.events.length === 0) return;
    const file = path.join(this.dataDir, `tracking-${new Date().toISOString().slice(0, 10)}.json`);
    let existing: TrackingEvent[] = [];
    if (fs.existsSync(file)) {
      try { existing = JSON.parse(fs.readFileSync(file, "utf-8")); } catch { /* ok */ }
    }
    existing.push(...this.events);
    fs.writeFileSync(file, JSON.stringify(existing, null, 2));
    this.events = [];
  }

  getRecentEvents(days: number = 7): TrackingEvent[] {
    const cutoff = Date.now() - days * 86400000;
    const results: TrackingEvent[] = [];
    for (const f of fs.readdirSync(this.dataDir)) {
      if (!f.endsWith(".json")) continue;
      try {
        const data = JSON.parse(fs.readFileSync(path.join(this.dataDir, f), "utf-8"));
        results.push(...data.filter((e: TrackingEvent) => new Date(e.timestamp).getTime() > cutoff));
      } catch { /* skip */ }
    }
    return results.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  getStats(): Record<string, number> {
    const events = this.getRecentEvents(30);
    const total = events.length;
    const successes = events.filter(e => e.result === "success").length;
    const avgReward = total > 0 ? events.reduce((s, e) => s + e.reward, 0) / total : 0;
    return { total, successes, failures: total - successes, avgReward: Math.round(avgReward * 100) / 100 };
  }
}

function main(): void {
  const tracker = new OpenClawTracker();
  const cmd = process.argv[2] || "stats";

  if (cmd === "stats") {
    console.log(JSON.stringify(tracker.getStats(), null, 2));
  } else if (cmd === "recent") {
    const days = parseInt(process.argv[3] || "7");
    console.log(JSON.stringify(tracker.getRecentEvents(days), null, 2));
  } else if (cmd === "track") {
    tracker.trackEvent({
      sessionId: process.env.SESSION_ID || "unknown",
      agentId: process.env.AGENT_ID || "main",
      action: process.argv[3] || "unknown",
      result: process.argv[4] || "success",
      reward: parseFloat(process.argv[5] || "0"),
      metadata: {},
    });
    tracker.flush();
    console.log("Event tracked");
  }
}

main();
