/** claw-rl consolidation merger */
export class ConsolidationMerger { merge(items: Array<{ id: string; content: string; score: number }>): { id: string; content: string; sourceCount: number } { const merged = items.map((i) => i.content).join(" | ").slice(0, 500); return { id: `merged-${Date.now()}`, content: merged, sourceCount: items.length }; } }
