/**
 * claw-rl CLI — TypeScript migration of Python scripts.
 *
 * Usage: npx tsx src/cli/index.ts <command> [args...]
 *
 * Commands:
 *   rules       Extract rules from experiences
 *   feedback    Collect user feedback
 *   daemon      Manage daemon process (start/stop/status)
 *   status      Check system status
 *   track       Track OpenClaw interactions
 *   bridge      Bridge to claw-mem/claw-ctx services
 */

const command = process.argv[2];

async function main(): Promise<void> {
  switch (command) {
    case "rules":
      await import("./get_rules");
      break;
    case "feedback":
      await import("./collect_feedback");
      break;
    case "daemon":
      await import("./daemon");
      break;
    case "status":
      await import("./status");
      break;
    case "track":
      await import("./track_openclaw");
      break;
    case "bridge":
      await import("./bridge");
      break;
    default:
      console.log("claw-rl CLI — Available commands: rules, feedback, daemon, status, track, bridge");
  }
}

main();
