/** claw-rl pattern: engine, types */
export interface Pattern { id: string; type: string; confidence: number; matches: number; }
export class PatternEngine { private patterns: Pattern[] = []; add(p: Pattern): void { this.patterns.push(p); } find(type: string): Pattern[] { return this.patterns.filter((p) => p.type === type); } best(): Pattern|null { return this.patterns.sort((a,b) => b.confidence - a.confidence)[0] ?? null; } }
