export interface Experience { id: string; task: string; action: string; reward: number; timestamp: number; }
export interface Policy { weights: Record<string,number>; updatedAt: number; }
