/** claw-rl memory bridge — TS migration */
export interface MemoryBridgeConfig {
  enabled: boolean;
  workspace?: string;
  autoSync: boolean;
  syncIntervalMs: number;
}

export interface SyncResult {
  synced: number;
  failed: number;
  durationMs: number;
}

export class MemoryBridge {
  private config: MemoryBridgeConfig;
  private lastSyncTime = 0;

  constructor(config: Partial<MemoryBridgeConfig> = {}) {
    this.config = {
      enabled: config.enabled ?? true,
      workspace: config.workspace,
      autoSync: config.autoSync ?? true,
      syncIntervalMs: config.syncIntervalMs ?? 60000,
    };
  }

  /** Sync RL experiences to claw-mem */
  async sync(experiences: Array<{ id: string; content: string; reward: number }>): Promise<SyncResult> {
    const start = Date.now();
    let synced = 0;
    let failed = 0;

    if (!this.config.enabled) {
      return { synced: 0, failed: 0, durationMs: 0 };
    }

    for (const exp of experiences) {
      try {
        // In production: call claw-mem API
        // await clawMem.store(exp.content, "episodic", ["rl_experience"]);
        synced++;
      } catch {
        failed++;
      }
    }

    this.lastSyncTime = Date.now();
    return { synced, failed, durationMs: Date.now() - start };
  }

  /** Check if enough time has passed for next sync */
  shouldSync(): boolean {
    return this.config.autoSync
      && (Date.now() - this.lastSyncTime >= this.config.syncIntervalMs);
  }

  get isEnabled(): boolean { return this.config.enabled; }

  get lastSync(): number { return this.lastSyncTime; }
}
