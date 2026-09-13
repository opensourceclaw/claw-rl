/** claw-rl feedback: scorer, collector, auto-collection */
export { AutoFeedbackCollector } from "./AutoFeedbackCollector.js";
export { Deduplicator } from "./Deduplicator.js";
export { AutoFeedbackConfigLoader } from "./config.js";
export { RetroAttribution } from "./retro_attribution.js";
export type { AttributionRecord, HostRunContext, MultiHopAttributionOptions, RetroAttributionOptions } from "./retro_attribution.js";
export { RetroStore } from "./retro_store.js";
export type { RetroStoreOptions } from "./retro_store.js";
export { DEFAULT_DEDUP_WINDOW_MS, DEFAULT_REWARD_MAPPING } from "./types.js";
export type { AutoFeedbackConfig, FeedbackEntry, OutcomePrecisionFace, RewardMapping, TaskOutcome } from "./types.js";
export class FeedbackScorer { score(feedback: string): number { const positive = ["thanks","great","good","perfect","works"]; const negative = ["bad","wrong","error","broken","fail"]; let s = 0; for (const w of positive) if (feedback.toLowerCase().includes(w)) s++; for (const w of negative) if (feedback.toLowerCase().includes(w)) s--; return Math.max(-1, Math.min(1, s)); } }
export class FeedbackCollector { private items: Array<{ feedback: string; score: number; ts: string }> = []; add(feedback: string, score: number): void { this.items.push({ feedback, score, ts: new Date().toISOString() }); } stats() { const avg = this.items.length > 0 ? this.items.reduce((s,i) => s + i.score, 0) / this.items.length : 0; return { count: this.items.length, avgScore: Math.round(avg * 100) / 100 }; } }
