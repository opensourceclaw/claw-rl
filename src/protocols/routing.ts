/** claw-rl protocols routing */
export class RoutingProtocol { private routes = new Map<string, string[]>(); addRoute(pattern: string, targets: string[]): void { this.routes.set(pattern, targets); } route(message: string): string[] { for (const [pattern, targets] of this.routes) if (message.includes(pattern)) return targets; return ["default"]; } }
