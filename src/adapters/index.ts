/** claw-rl adapters: model, env, cache, logger */
export class ModelAdapterV2 { constructor(private model: string) {} format(messages: Array<{role:string;content:string}>): Record<string,unknown> { return { model: this.model, messages, max_tokens: 4096 }; } }
export class EnvAdapter { get(key: string, fallback = ""): string { return process.env[key] ?? fallback; } }
export class CacheAdapter { private store = new Map<string, unknown>(); get<T>(k: string): T|undefined { return this.store.get(k) as T; } set(k: string, v: unknown): void { this.store.set(k, v); } }
export class LoggerAdapter { log(level: string, msg: string): void { console.log(`[${level}] ${msg}`); } }
