/** claw-rl rule visualizer — TS migration */
export interface RuleVisualization {
  id: string;
  condition: string;
  action: string;
  successRate: number;
  usage: number;
  lastUsed: string;
  active: boolean;
}

export class RuleVisualizer {
  /** Generate ASCII summary of rule performance */
  summarize(rules: RuleVisualization[]): string {
    const lines: string[] = ["Rule Performance Summary", "=".repeat(40)];

    const sorted = [...rules].sort((a, b) => b.successRate - a.successRate);
    for (const r of sorted.slice(0, 10)) {
      const bar = this.progressBar(r.successRate);
      const status = r.active ? "🟢" : "🔴";
      lines.push(`${status} ${r.id.padEnd(20)} ${bar} ${(r.successRate * 100).toFixed(0)}% (${r.usage}x)`);
    }

    return lines.join("\n");
  }

  /** Export rules as JSON */
  exportJSON(rules: RuleVisualization[]): string {
    return JSON.stringify(rules, null, 2);
  }

  /** Generate ASCII progress bar */
  private progressBar(rate: number, width = 20): string {
    const filled = Math.round(rate * width);
    return "[" + "█".repeat(filled) + "░".repeat(width - filled) + "]";
  }
}
