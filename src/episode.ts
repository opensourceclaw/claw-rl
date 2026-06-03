/** claw-rl Episode — TS migration */
export interface Episode {
  id: string;
  task: string;
  action: string;
  reward: number;
  steps: number;
  durationMs: number;
  success: boolean;
  timestamp: string;
  metadata: Record<string, string>;
}

export class EpisodeTracker {
  private episodes: Episode[] = [];
  private maxEpisodes: number;

  constructor(maxEpisodes = 1000) {
    this.maxEpisodes = maxEpisodes;
  }

  record(task: string, action: string, reward: number, steps: number, durationMs: number, metadata: Record<string, string> = {}): Episode {
    const episode: Episode = {
      id: `ep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      task, action, reward, steps, durationMs,
      success: reward > 0,
      timestamp: new Date().toISOString(),
      metadata,
    };

    this.episodes.push(episode);
    if (this.episodes.length > this.maxEpisodes) {
      this.episodes = this.episodes.slice(-this.maxEpisodes);
    }

    return episode;
  }

  /** Get success rate */
  successRate(): number {
    if (this.episodes.length === 0) return 0;
    return Math.round(
      (this.episodes.filter((e) => e.success).length / this.episodes.length) * 100
    ) / 100;
  }

  /** Get average reward */
  averageReward(): number {
    if (this.episodes.length === 0) return 0;
    return Math.round(
      (this.episodes.reduce((s, e) => s + e.reward, 0) / this.episodes.length) * 100
    ) / 100;
  }

  recent(limit = 20): Episode[] { return this.episodes.slice(-limit); }

  get count(): number { return this.episodes.length; }

  reset(): void { this.episodes = []; }
}
