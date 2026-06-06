/**
 * collect_feedback — Collect user feedback for RL training.
 * TS migration of skill/scripts/collect_feedback.py
 */
import * as fs from "fs";
import * as path from "path";

interface FeedbackEntry {
  id: string;
  taskId: string;
  action: string;
  result: "success" | "failure";
  rating: number;
  comment: string;
  timestamp: string;
}

function collectFeedback(dataDir: string, days: number = 7): FeedbackEntry[] {
  const feedback: FeedbackEntry[] = [];
  const feedbackDir = path.join(dataDir, "feedback");
  if (!fs.existsSync(feedbackDir)) return feedback;

  const cutoff = Date.now() - days * 86400000;

  for (const file of fs.readdirSync(feedbackDir)) {
    if (!file.endsWith(".json")) continue;
    const filePath = path.join(feedbackDir, file);
    try {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs < cutoff) continue;
      const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      if (Array.isArray(data)) {
        for (const entry of data) {
          feedback.push({
            id: entry.id || file,
            taskId: entry.task_id || entry.taskId || "",
            action: entry.action || "",
            result: entry.result || "success",
            rating: entry.rating || entry.reward || 0,
            comment: entry.comment || entry.context || "",
            timestamp: entry.timestamp || stat.mtime.toISOString(),
          });
        }
      }
    } catch { /* skip */ }
  }
  return feedback.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

function main(): void {
  const dataDir = process.argv[2] || path.join(process.cwd(), "data");
  const days = parseInt(process.argv[3] || "7");
  const feedback = collectFeedback(dataDir, days);
  console.log(JSON.stringify(feedback, null, 2));
}

main();
