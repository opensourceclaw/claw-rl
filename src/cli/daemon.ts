/**
 * daemon — Background process for claw-rl continuous learning.
 * TS migration of skill/scripts/daemon.py
 */
import * as fs from "fs";
import * as path from "path";

const PID_FILE = path.join(process.cwd(), ".claw-rl-daemon.pid");
const LOG_FILE = path.join(process.cwd(), "logs", "claw-rl-daemon.log");

function isRunning(): boolean {
  if (!fs.existsSync(PID_FILE)) return false;
  try {
    const pid = parseInt(fs.readFileSync(PID_FILE, "utf-8").trim());
    process.kill(pid, 0); // Signal 0 checks if process exists
    return true;
  } catch { return false; }
}

function start(): void {
  if (isRunning()) {
    console.log("Daemon already running");
    process.exit(1);
  }
  fs.writeFileSync(PID_FILE, String(process.pid));
  fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
  console.log(`Daemon started (PID: ${process.pid})`);

  const interval = parseInt(process.env.CLAW_RL_INTERVAL || "300000");
  setInterval(() => {
    const log = `[${new Date().toISOString()}] Learning cycle tick\n`;
    fs.appendFileSync(LOG_FILE, log);
    // Learning cycle logic would go here
  }, interval);

  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

function stop(): void {
  if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE);
  console.log("Daemon stopped");
  process.exit(0);
}

function status(): string {
  return isRunning() ? "running" : "stopped";
}

function main(): void {
  const cmd = process.argv[2] || "status";
  if (cmd === "start") start();
  else if (cmd === "stop") stop();
  else console.log(`Daemon status: ${status()}`);
}

main();
