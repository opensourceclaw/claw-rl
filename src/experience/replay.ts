/** claw-rl experience replay buffer v2 — TS migration */
export class ExperienceReplay {
  private buffer: Array<{ state: number[]; action: number; reward: number; nextState: number[]; done: boolean }> = [];
  constructor(private capacity = 10000) {}
  push(state: number[], action: number, reward: number, nextState: number[], done: boolean): void {
    this.buffer.push({ state, action, reward, nextState, done });
    if (this.buffer.length > this.capacity) this.buffer.shift();
  }
  sample(batchSize: number) { const n = Math.min(batchSize, this.buffer.length); const result = []; for (let i = 0; i < n; i++) result.push(this.buffer[Math.floor(Math.random() * this.buffer.length)]); return result; }
  get size(): number { return this.buffer.length; }
}

export { ExperienceReplay as ReplayBuffer };
