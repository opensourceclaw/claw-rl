/**
 * stop_daemon — Shell wrapper to stop claw-rl daemon.
 * TS migration of scripts/stop_daemon.py
 *
 * Usage: npx tsx src/cli/stop_daemon.ts
 */
import * as fs from "fs";
import * as path from "path";

function main(): void {
  const pidFile = path.join(process.cwd(), ".claw-rl-daemon.pid");

  if (!fs.existsSync(pidFile)) {
    console.log("Daemon is not running (no PID file)");
    process.exit(0);
  }

  try {
    const pid = parseInt(fs.readFileSync(pidFile, "utf-8").trim());
    process.kill(pid, "SIGTERM");
    console.log(`Sent SIGTERM to daemon (PID: ${pid})`);
    fs.unlinkSync(pidFile);
  } catch (e: any) {
    if (e.code === "ESRCH") {
      console.log("Daemon process not found, cleaning up PID file");
      fs.unlinkSync(pidFile);
    } else {
      console.error("Failed to stop daemon:", e.message);
      process.exit(1);
    }
  }
}

main();
