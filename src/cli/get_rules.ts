/**
 * get_rules — Extract rules from learned experiences.
 * TS migration of skill/scripts/get_rules.py
 */
import * as fs from "fs";
import * as path from "path";

interface Rule {
  name: string;
  pattern: string;
  confidence: number;
  source: string;
  timestamp: string;
}

function extractRules(dataDir: string): Rule[] {
  const rules: Rule[] = [];
  const skillsDir = path.join(dataDir, "skills");
  if (!fs.existsSync(skillsDir)) return rules;

  for (const file of fs.readdirSync(skillsDir)) {
    if (!file.endsWith(".json")) continue;
    try {
      const data = JSON.parse(fs.readFileSync(path.join(skillsDir, file), "utf-8"));
      if (data.rules && Array.isArray(data.rules)) {
        for (const r of data.rules) {
          rules.push({
            name: r.name || file.replace(".json", ""),
            pattern: r.pattern || r.trigger || "",
            confidence: r.confidence || 0.5,
            source: file,
            timestamp: r.timestamp || new Date().toISOString(),
          });
        }
      }
    } catch { /* skip invalid files */ }
  }
  return rules;
}

function main(): void {
  const dataDir = process.argv[2] || path.join(process.cwd(), "data");
  const rules = extractRules(dataDir);
  console.log(JSON.stringify(rules, null, 2));
}

main();
