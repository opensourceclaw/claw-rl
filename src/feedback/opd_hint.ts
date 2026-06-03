/** claw-rl OPD hint extractor */
export class OPDHintExtractor {
  extract(feedback: string): string[] {
    const hints: string[] = [];
    const lower = feedback.toLowerCase();
    if (lower.includes("should")) hints.push(feedback.match(/should\s+([^,.]+)/)?.[1] ?? "improve");
    if (lower.includes("instead")) hints.push(feedback.match(/instead\s+([^,.]+)/)?.[1] ?? "alternative");
    if (lower.includes("try")) hints.push(feedback.match(/try\s+([^,.]+)/)?.[1] ?? "experiment");
    return hints.length > 0 ? hints : [feedback.slice(0, 100)];
  }
}
