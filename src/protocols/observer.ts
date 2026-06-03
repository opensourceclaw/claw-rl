/** claw-rl protocols: observer, decision_maker, signal_adapter */
export class ProtocolObserver { private events: Array<{ type: string; data: unknown; ts: string }> = []; observe(type: string, data: unknown): void { this.events.push({ type, data, ts: new Date().toISOString() }); } }
export class DecisionMaker { decide(options: Array<{ name: string; score: number }>): string { return options.sort((a, b) => b.score - a.score)[0]?.name ?? "default"; } }
export class SignalAdapter { adapt(signal: { type: string; value: number }): { normalized: number } { return { normalized: Math.tanh(signal.value) }; } }
