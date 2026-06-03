/** claw-rl config manager */
export class ConfigManager {
  private config: Record<string, unknown> = {};
  load(defaults: Record<string, unknown>): void { this.config = { ...defaults, ...this.config }; }
  get<T>(key: string, fallback?: T): T { return (this.config[key] as T) ?? fallback as T; }
  set(key: string, value: unknown): void { this.config[key] = value; }
  getAll(): Record<string, unknown> { return { ...this.config }; }
}
