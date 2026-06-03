// claw-rl v5.0.0 — Type Definitions

export interface RLFeedback {
  task: string; result: string; success: boolean;
  tool?: string; durationMs?: number; metadata?: Record<string, unknown>;
}

export interface LearnedRule {
  ruleId: string; content: string; confidence: number;
  source: string; createdAt: number; hits: number;
  lastUsed?: number;
}

export interface MABArm {
  name: string; successes: number; failures: number;
  getSample(): number;
}

export interface LearningState {
  totalFeedback: number; successRate: number;
  learnedRules: number; lastLearnAt: number;
}

export interface StrategySuggestion {
  recommendedTool: string; confidence: number;
  reasoning: string; alternatives: string[];
}
