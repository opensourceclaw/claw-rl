/** claw-rl consciousness c2 bridge */
export class C2Bridge { private callbacks: Array<(signal: { type: string; confidence: number }) => void> = []; onSignal(cb: (signal: { type: string; confidence: number }) => void): void { this.callbacks.push(cb); } emit(type: string, confidence: number): void { for (const cb of this.callbacks) cb({ type, confidence }); } }
