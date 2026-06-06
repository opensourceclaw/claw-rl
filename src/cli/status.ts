/**
 * status — Check claw-rl system status.
 * TS migration of skill/scripts/status.py
 */
import * as fs from "fs";
import * as path from "path";

interface SystemStatus {
  daemon: string;
  skills: number;
  experiences: number;
  rules: number;
  lastLearningCycle: string | null;
  version: string;
}

function checkStatus(dataDir: string): SystemStatus {
  const pidFile = path.join(process.cwd(), ".claw-rl-daemon.pid");
  let daemonStatus = "stopped";
  if (fs.existsSync(pidFile)) {
    try {
      const pid = parseInt(fs.readFileSync(pidFile, "utf-8").trim());
      process.kill(pid, 0);
      daemonStatus = `running (PID: ${pid})`;
    } catch { daemonStatus = "stopped (stale pid)"; }
  }

  const skillsDir = path.join(dataDir, "skills");
  const expDir = path.join(dataDir, "experiences");
  const rulesDir = path.join(dataDir, "rules");

  const skills = fs.existsSync(skillsDir) ? fs.readdirSync(skillsDir).filter(f => f.endsWith(".json")).length : 0;
  const experiences = fs.existsSync(expDir) ? fs.readdirSync(expDir).filter(f => f.endsWith(".json")).length : 0;
  const rules = fs.existsSync(rulesDir) ? fs.readdirSync(rulesDir).filter(f => f.endsWith(".json")).length : 0;

  const logFile = path.join(process.cwd(), "logs", "claw-rl-daemon.log");
  let lastCycle: string | null = null;
  if (fs.existsSync(logFile)) {
    const lines = fs.readFileSync(logFile, "utf-8").split("\n").filter(Boolean);
    if (lines.length > 0) lastCycle = lines[lines.length - 1].slice(1, 25);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf-8"));

  return { daemon: daemonStatus, skills, experiences, rules, lastLearningCycle: lastCycle, version: pkg.version };
}

function main(): void {
  const dataDir = process.argv[2] || path.join(process.cwd(), "data");
  console.log(JSON.stringify(checkStatus(dataDir), null, 2));
}

main();
