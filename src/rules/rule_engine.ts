// Copyright 2026 Peter Cheng — Licensed Apache-2.0

/** claw-rl v5.0.0 — Rule Engine (binary RL + OPD hint extraction) */

import type { LearnedRule, RLFeedback, StrategySuggestion } from "../types";

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface RuleEngineOptions {
  /** Directory where learned rules are persisted. In-memory only when omitted. */
  workspaceDir?: string;
  /** Test hook: skip persistence entirely. */
  persist?: boolean;
  /** Optional sink for persistence/load problems. Silent when omitted. */
  onWarn?: (message: string) => void;
}

/** On-disk shape. Keys are stored explicitly so reload never re-derives them. */
interface StoreEntries {
  version: 3;
  totalFeedback: number;
  successCount: number;
  lastLearnAt: number;
  rules: Array<{ key: string; rule: LearnedRule }>;
}

const STORE_VERSION = 3;
/** v6.8.1 wrote version 2 with ASCII-only keys that cannot be re-derived. */
const LEGACY_STORE_VERSION = 2;

/** Untrusted on-disk shape; every field is validated before use. */
interface RawStoreEntries extends Partial<Omit<StoreEntries, "version">> {
  version?: number;
}

export class RuleEngine {
  private rules: Map<string, LearnedRule> = new Map();
  private _totalFeedback = 0;
  private _successCount = 0;
  private _lastLearnAt = 0;
  private readonly storeFile: string | null;
  private readonly onWarn: ((message: string) => void) | undefined;

  constructor(opts: RuleEngineOptions = {}) {
    const dir = opts.workspaceDir;
    this.onWarn = opts.onWarn;
    this.storeFile =
      dir && opts.persist !== false ? path.join(dir, "learned-rules.json") : null;
    if (this.storeFile) this.loadFromDisk();
  }

  /** Collect feedback and try to learn rules. */
  collectFeedback(feedback: RLFeedback): void {
    this._totalFeedback++;
    if (feedback.success) this._successCount++;

    // Binary RL: if pattern repeats with success, create rule
    const key = this._taskKey(feedback.task);
    if (feedback.success) {
      const existing = this.rules.get(key);
      if (existing) {
        existing.hits++;
        existing.confidence = Math.min(1, existing.confidence + 0.05);
        existing.lastUsed = Date.now();
      } else {
        this.rules.set(key, {
          ruleId: `rule_${Date.now().toString(36)}`,
          content: `Pattern: ${feedback.task.slice(0, 80)} → ${feedback.tool || "auto"}`,
          confidence: 0.3,
          source: "binary_rl",
          createdAt: Date.now(),
          hits: 1,
        });
      }
      this._lastLearnAt = Date.now();
    }

    // Counters change on every feedback, success or not — persist once, here.
    this.persist();
  }

  /** Get learned rules sorted by relevance + confidence. */
  getLearnedRules(topK = 10, context?: Record<string, unknown>): LearnedRule[] {
    return [...this.rules.values()]
      .sort((a, b) => b.confidence * b.hits - a.confidence * a.hits)
      .slice(0, topK);
  }

  /** Suggest the best strategy based on learned rules. */
  suggest(task: string): StrategySuggestion {
    const key = this._taskKey(task);
    const rule = this.rules.get(key);
    if (rule && rule.confidence > 0.5) {
      return {
        recommendedTool: rule.content,
        confidence: rule.confidence,
        reasoning: `Rule ${rule.ruleId}: ${rule.hits} successful uses`,
        alternatives: [],
      };
    }
    return {
      recommendedTool: "auto-detect",
      confidence: 0.5,
      reasoning: "No strong pattern learned yet",
      alternatives: ["claude-code", "picode"],
    };
  }

  get state() {
    return {
      totalFeedback: this._totalFeedback,
      successRate: this._totalFeedback > 0
        ? this._successCount / this._totalFeedback : 0,
      learnedRules: this.rules.size,
      // 0 means "never learned"; do not fake freshness.
      lastLearnAt: this._lastLearnAt,
    };
  }

  /** Persist learned rules + counters so restarts keep their history. */
  private persist(): void {
    if (!this.storeFile) return;
    const tmp = `${this.storeFile}.tmp`;
    try {
      fs.mkdirSync(path.dirname(this.storeFile), { recursive: true });
      const payload: StoreEntries = {
        version: STORE_VERSION,
        totalFeedback: this._totalFeedback,
        successCount: this._successCount,
        lastLearnAt: this._lastLearnAt,
        rules: [...this.rules.entries()].map(([key, rule]) => ({ key, rule })),
      };
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2));
      // Same-directory rename is atomic on POSIX; a crash leaves either the
      // old file or the new one, never a truncated JSON body.
      fs.renameSync(tmp, this.storeFile);
    } catch (err) {
      try {
        fs.rmSync(tmp, { force: true });
      } catch {
        // Nothing further to do; the original file is untouched.
      }
      // Persistence is best-effort; in-memory state remains complete.
      // A warning sink that throws must not turn a failed write into a
      // failed feedback collection.
      try {
        this.onWarn?.(`[claw-rl] rule store persist failed: ${String(err)}`);
      } catch {
        // ignore
      }
    }
  }

  private loadFromDisk(): void {
    if (!this.storeFile || !fs.existsSync(this.storeFile)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.storeFile, "utf8")) as RawStoreEntries;
      if (raw?.version === LEGACY_STORE_VERSION) {
        // v2 keys were derived with the ASCII-only _taskKey and cannot be
        // reliably re-derived from rule.content, so reset once and rewrite
        // the store as v3 immediately. Waiting for the next feedback would
        // re-run this migration on every start until something is learned.
        this.reset();
        this.persist();
        return;
      }
      const entries = raw?.rules;
      // Validate the whole file before touching state: a half-valid store
      // would otherwise leave counters loaded but rules missing.
      if (raw?.version !== STORE_VERSION || !Array.isArray(entries)) {
        throw new Error(`unsupported or malformed store (version=${String(raw?.version)})`);
      }
      const next = new Map<string, LearnedRule>();
      for (const entry of entries) {
        if (!entry || typeof entry.key !== "string" || !entry.key) {
          throw new Error("store entry missing key");
        }
        const rule = entry.rule;
        if (
          !rule ||
          typeof rule.ruleId !== "string" ||
          typeof rule.content !== "string" ||
          typeof rule.confidence !== "number" ||
          typeof rule.hits !== "number"
        ) {
          throw new Error(`store entry ${entry.key} malformed`);
        }
        next.set(entry.key, rule);
      }
      this.rules = next;
      this._totalFeedback = Number.isFinite(raw.totalFeedback) ? Number(raw.totalFeedback) : 0;
      this._successCount = Number.isFinite(raw.successCount) ? Number(raw.successCount) : 0;
      this._lastLearnAt = Number.isFinite(raw.lastLearnAt) ? Number(raw.lastLearnAt) : 0;
    } catch (err) {
      // Corrupt store: start clean rather than crash the plugin.
      this.reset();
      try {
        this.onWarn?.(`[claw-rl] rule store unreadable, starting clean: ${String(err)}`);
      } catch {
        // ignore
      }
    }
  }

  private reset(): void {
    this.rules = new Map();
    this._totalFeedback = 0;
    this._successCount = 0;
    this._lastLearnAt = 0;
  }

  /**
   * Stable key for a task: the first 16 hex chars of a SHA-256 over the
   * trimmed, lowercased task (first 80 chars). Distinct tasks stay distinct
   * for every script and punctuation (issue #26), while case-only variants
   * share a key. Slug normalisation can never be injective — collapsing runs
   * of non-alphanumerics merged `Fix C++ build` with `Fix C# build`.
   */
  private _taskKey(task: string): string {
    return createHash("sha256")
      .update(task.trim().toLowerCase().slice(0, 80))
      .digest("hex")
      .slice(0, 16);
  }
}
