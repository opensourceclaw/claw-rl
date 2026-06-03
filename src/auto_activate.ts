/** claw-rl auto-activation — TS migration */
export interface ActivationResult {
  activated: boolean;
  reason: string;
  timestamp: string;
  envVar: boolean;
  configFile: boolean;
}

export class AutoActivator {
  private activated = false;

  /** Check and activate based on env var or config */
  check(): ActivationResult {
    const envEnabled = process.env.CLAWRL_ENABLED === "1";
    const configEnabled = this.checkConfigFile();
    const now = new Date().toISOString();

    if (envEnabled) {
      this.activated = true;
      return { activated: true, reason: "CLAWRL_ENABLED=1", timestamp: now, envVar: true, configFile: configEnabled };
    }

    if (configEnabled) {
      this.activated = true;
      return { activated: true, reason: "Config file enabled", timestamp: now, envVar: false, configFile: true };
    }

    return { activated: false, reason: "Not enabled (set CLAWRL_ENABLED=1 or update config)", timestamp: now, envVar: false, configFile: false };
  }

  private checkConfigFile(): boolean {
    try {
      const fs = require("fs");
      const path = require("path");
      const configPath = path.join(process.env.HOME || "/tmp", ".claw-rl", "config.json");
      if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
        return config.enabled === true;
      }
    } catch {
      // Config not available
    }
    return false;
  }

  get isActive(): boolean { return this.activated; }
}
