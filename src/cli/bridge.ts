/**
 * bridge — Utility bridge between claw-rl and other claw-* services.
 * TS migration of scripts/bridge.py
 */
import { execSync } from "child_process";

interface BridgeCommand {
  service: string;
  action: string;
  payload: Record<string, unknown>;
}

function sendCommand(cmd: BridgeCommand): string {
  const json = JSON.stringify(cmd);

  switch (cmd.service) {
    case "claw-mem":
      return execSync(`echo '${json}' | npx tsx src/cli/bridge-handler.ts`, { encoding: "utf-8" });
    case "claw-ctx":
      return execSync(`echo '${json}' | npx tsx src/cli/bridge-handler.ts --ctx`, { encoding: "utf-8" });
    default:
      return JSON.stringify({ error: `unknown service: ${cmd.service}` });
  }
}

function handleMemoryCommand(action: string, payload: Record<string, unknown>): string {
  switch (action) {
    case "store":
      return JSON.stringify({ stored: true, key: payload.key || "default" });
    case "retrieve":
      return JSON.stringify({ results: [], query: payload.query });
    case "health":
      return JSON.stringify({ status: "healthy", version: "6.9.0" });
    default:
      return JSON.stringify({ error: `unknown action: ${action}` });
  }
}

function handleContextCommand(action: string, payload: Record<string, unknown>): string {
  switch (action) {
    case "assemble":
      return JSON.stringify({ assembled: true, tokens: payload.budget || 4000 });
    case "compact":
      return JSON.stringify({ compacted: true, saved: 1000 });
    case "drift":
      return JSON.stringify({ drift: 0.3, alerts: [] });
    default:
      return JSON.stringify({ error: `unknown action: ${action}` });
  }
}

function main(): void {
  const input = process.argv.includes("--ctx") ? process.argv[process.argv.indexOf("--ctx") + 1] || "" : "";
  const isCtx = process.argv.includes("--ctx");

  if (!input) {
    // Read from stdin
    const chunks: Buffer[] = [];
    process.stdin.on("data", (chunk) => chunks.push(chunk));
    process.stdin.on("end", () => {
      try {
        const cmd: BridgeCommand = JSON.parse(Buffer.concat(chunks).toString());
        if (isCtx) console.log(handleContextCommand(cmd.action, cmd.payload));
        else console.log(handleMemoryCommand(cmd.action, cmd.payload));
      } catch { console.log(JSON.stringify({ error: "invalid input" })); }
    });
  } else {
    try {
      const cmd: BridgeCommand = JSON.parse(input);
      if (isCtx) console.log(handleContextCommand(cmd.action, cmd.payload));
      else console.log(handleMemoryCommand(cmd.action, cmd.payload));
    } catch { console.log(JSON.stringify({ error: "invalid input" })); }
  }
}

main();
