/** claw-rl adapters base adapter */ export class BaseAdapter { constructor(protected name: string) {} log(msg: string): void { console.log(`[${this.name}] ${msg}`); } }
