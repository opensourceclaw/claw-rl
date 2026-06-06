/**
 * start_daemon — Shell wrapper to start claw-rl daemon.
 * TS migration of scripts/start_daemon.py
 *
 * Usage: npx tsx src/cli/start_daemon.ts [--background]
 */
import { spawn, execSync } from "child_process";
import * as path from "path";

function main(): void {
  const background = process.argv.includes("--background");
  const daemonScript = path.join(__dirname, "daemon.ts");

  if (background) {
    const child = spawn("npx", ["tsx", daemonScript, "start"], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    console.log(`Daemon started in background (PID: ${child.pid})`);
  } else {
    console.log("Starting daemon in foreground...");
    execSync(`npx tsx ${daemonScript} start`, { stdio: "inherit" });
  }
}

main();
