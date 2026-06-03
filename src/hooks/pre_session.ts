/** claw-rl hooks pre/post session */ import { HookManager } from "./manager";
export class PreSessionHook { constructor(private manager: HookManager) {} run(ctx: Record<string, unknown>): Record<string, unknown> { return this.manager.run("pre_action", { metadata: ctx }).metadata; } }
export class PostSessionHook { constructor(private manager: HookManager) {} run(ctx: Record<string, unknown>): Record<string, unknown> { return this.manager.run("post_action", { metadata: ctx }).metadata; } }
