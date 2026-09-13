/**
 * claw-rl v6.6.0 (T2) — AttributionRecord JSON 落盘存储（§4.4）
 *
 * 落盘路径：`.devclaw/rl-retro-attributions.json`（默认可注入，对齐 rsi
 * EffectTracker 的 .devclaw 惯例）。store 是事实源：applyAttribution 的
 * 消耗不删记录（可审计可回滚，R3）。幂等重放无副作用——recordAll 按
 * regressionEventId 去重。
 *
 * NODE_ENV=test 守卫（对齐 rsi error-pattern-sink 惯例）：缺省路径 + test
 * → memory-only，杜绝全量测试误写共享 workspace；测试一律注入 tmpdir
 * 路径显式验证真实落盘。
 */
import * as fs from "node:fs";
import * as path from "node:path";
import type { AttributionRecord } from "./retro_attribution.js";

export interface RetroStoreOptions {
  /** 落盘路径；缺省 .devclaw/rl-retro-attributions.json（cwd 相对） */
  file?: string;
  logger?: Pick<Console, "warn">;
}

const DEFAULT_FILE = path.join(".devclaw", "rl-retro-attributions.json");

export class RetroStore {
  private records = new Map<string, AttributionRecord>();
  private file: string | null;
  private logger: Pick<Console, "warn">;
  /** v6.7.0（L2）已见批集合：同一 regressionBatchId 重复 append 整批拒收（幂等强模式） */
  private batches = new Set<string>();

  constructor(opts: RetroStoreOptions = {}) {
    this.file = opts.file ?? (process.env.NODE_ENV === "test" ? null : DEFAULT_FILE);
    this.logger = opts.logger ?? console;
    if (this.file) this.loadFromDisk();
  }

  /**
   * 记录全部 records：L1 按 regressionEventId 去重（v6.6.0）；v6.7.0（L2）批去重——
   * 批内任一 record 的 regressionBatchId 已见过 → 整批拒收（返回 0 + warn），多跳链
   * 重放不叠加。返回新增条数。
   */
  recordAll(records: AttributionRecord[]): number {
    const batchIds = new Set<string>();
    for (const rec of records) {
      const b = rec?.regressionBatchId;
      if (typeof b === "string" && b) batchIds.add(b);
    }
    for (const b of batchIds) {
      if (this.batches.has(b)) {
        this.logger.warn(`[claw-rl] retro-store: batch ${b} already recorded — rejected (idempotent replay)`);
        return 0;
      }
    }
    let added = 0;
    for (const rec of records) {
      if (!rec || typeof rec.regressionEventId !== "string" || !rec.regressionEventId) continue;
      if (this.records.has(rec.regressionEventId)) continue;
      this.records.set(rec.regressionEventId, rec);
      if (typeof rec.regressionBatchId === "string" && rec.regressionBatchId) this.batches.add(rec.regressionBatchId);
      added++;
    }
    if (added > 0 && this.file) this.persist();
    return added;
  }

  /** 全部记录快照（构造时 load 入内存） */
  all(): AttributionRecord[] { return [...this.records.values()]; }

  count(): number { return this.records.size; }

  private persist(): void {
    try {
      fs.mkdirSync(path.dirname(this.file!), { recursive: true });
      fs.writeFileSync(this.file!, JSON.stringify([...this.records.values()], null, 2));
    } catch (err) {
      // 落盘失败不吞记录：内存态仍完整（本次会话可审计），warn 提示持久化缺口
      this.logger.warn(`[claw-rl] retro-store persist failed: ${String(err)}`);
    }
  }

  private loadFromDisk(): void {
    try {
      const raw = fs.readFileSync(this.file!, "utf8");
      const arr: unknown = JSON.parse(raw);
      if (!Array.isArray(arr)) {
        this.logger.warn(`[claw-rl] retro-store load: file not an array, ignoring (${this.file})`);
        return;
      }
      for (const rec of arr) {
        if (rec && typeof (rec as AttributionRecord).regressionEventId === "string") {
          this.records.set((rec as AttributionRecord).regressionEventId, rec as AttributionRecord);
          const b = (rec as AttributionRecord).regressionBatchId;
          if (typeof b === "string" && b) this.batches.add(b);
        }
      }
    } catch (err) {
      // ENOENT（首次运行无文件）静默；损坏 JSON → warn + 空启动（降级不抛）
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") {
        this.logger.warn(`[claw-rl] retro-store load failed: ${String(err)}`);
      }
    }
  }
}
