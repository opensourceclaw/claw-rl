/**
 * claw-rl v6.1.0 — IRLearningCapability Interface
 * OpenClaw Capability Layer registration.
 */

export interface RLCycleResult {
  reward: number;
  action: string;
  confidence: number;
  timestamp: string;
}

export interface Pattern {
  id: string;
  content: string;
  priority: "high" | "medium" | "low";
  source: string;
  createdAt: string;
  hits: number;
}

export interface TrainingConfig {
  epochs?: number;
  learningRate?: number;
  batchSize?: number;
  autoSave?: boolean;
}

export interface TrainingResult {
  success: boolean;
  epochs: number;
  loss: number;
  modelPath?: string;
  error?: string;
}

export interface LearningStats {
  totalCycles: number;
  totalPatterns: number;
  averageReward: number;
  lastTrainedAt?: string;
}

export interface IRLearningCapability {
  runCycle(input: unknown): Promise<RLCycleResult>;
  minePatterns(): Promise<Pattern[]>;
  getReward(action: unknown, outcome: unknown): Promise<number>;
  train(config?: TrainingConfig): Promise<TrainingResult>;
  getStats(): Promise<LearningStats>;
}
