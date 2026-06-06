/**
 * claw-rl Plugin for OpenClaw
 *
 * Architecture: Direct TypeScript (no Python subprocess)
 * - Plugin imports RuleEngine, ThompsonSampling, EpsilonGreedy directly
 * - Zero subprocess overhead
 * - Minimal latency
 *
 * @packageDocumentation
 */

import { ThompsonSampling } from '../dist/mab/thompson.js';
import { EpsilonGreedy } from '../dist/mab/epsilon_greedy.js';
import { RuleEngine } from '../dist/rules/rule_engine.js';
import type { RLFeedback } from '../dist/types.js';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Plugin configuration
 */
interface ClawRLConfig {
  workspaceDir?: string;
  autoInject?: boolean;
  autoLearn?: boolean;
  topK?: number;
  debug?: boolean;
}

/**
 * OpenClaw Plugin API (minimal interface)
 */
interface OpenClawPluginApi {
  id: string;
  name: string;
  version?: string;
  description?: string;
  source: string;
  rootDir?: string;
  config: any;
  pluginConfig?: Record<string, unknown>;
  logger: {
    info: (...args: any[]) => void;
    error: (...args: any[]) => void;
    warn: (...args: any[]) => void;
    debug: (...args: any[]) => void;
  };

  registerTool(factory: (ctx: any) => any, opts?: { names: string[] }): void;
  on(eventName: string, handler: (event: any, ctx: any) => Promise<any | void>): void;
  registerService(service: { id: string; start: () => Promise<void>; stop: () => Promise<void> }): void;
}

/**
 * Plugin Definition
 */
interface PluginDefinition {
  id?: string;
  name?: string;
  description?: string;
  version?: string;
  kind?: 'context-engine';
  configSchema?: any;
  register?: (api: OpenClawPluginApi) => void | Promise<void>;
}

// ============================================================================
// TsBridge — direct RuleEngine wrapper (replaces Python subprocess)
// ============================================================================

/**
 * Bridge that wraps the TS RuleEngine directly, mapping method names
 * to the corresponding RuleEngine operations.
 */
class TsBridge {
  private _engine: RuleEngine;
  private _ready = false;
  private _logger: OpenClawPluginApi['logger'];

  constructor(config: ClawRLConfig, logger: OpenClawPluginApi['logger']) {
    this._logger = logger;
    this._engine = new RuleEngine();
    this._ready = true;
    logger.info('[claw-rl TS] v5.0.0 initialized (no Python subprocess)');
  }

  isReady(): boolean {
    return this._ready;
  }

  async start(): Promise<void> {
    this._ready = true;
  }

  async stop(): Promise<void> {
    this._ready = false;
  }

  /**
   * Dispatch a method call to the appropriate RuleEngine operation.
   */
  async call(method: string, params?: any): Promise<any> {
    switch (method) {
      case 'status':
      case 'learning_status':
        return this._engine.state;

      case 'collect_feedback': {
        const fb = params?.feedback || 'unknown';
        const feedback: RLFeedback = {
          task: typeof params?.context?.message?.content === 'string'
            ? params.context.message.content
            : params?.context?.task || fb,
          result: fb,
          success: fb === 'positive',
          tool: params?.context?.tool,
        };
        this._engine.collectFeedback(feedback);
        return { status: 'ok' };
      }

      case 'get_rules':
      case 'get_learned_rules': {
        const rules = this._engine.getLearnedRules(
          params?.top_k || params?.topK || 10,
          params?.context ? { context: params.context } : undefined,
        );
        return { rules };
      }

      case 'process_learning':
        return { status: 'ok', message: 'Learning is inline; no batch processing needed' };

      case 'initialize':
      case 'ping':
      case 'shutdown':
        return { status: 'ok' };

      default:
        return { status: 'not_available', message: `Method '${method}' is not available in direct TS mode` };
    }
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Safely extract text content from a message content field.
 * OpenClaw content can be a plain string or array of content blocks.
 */
function getTextContent(content: any): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((block: any) => block?.type === 'text' && typeof block.text === 'string')
      .map((block: any) => block.text)
      .join(' ');
  }
  return '';
}

/**
 * Extract feedback from event
 */
function extractFeedbackFromEvent(event: any): { feedback: string; context: any } | null {
  if (event?.message?.content) {
    const textContent = getTextContent(event.message.content);
    if (!textContent) return null;
    const content = textContent.toLowerCase();

    if (content.includes('\u{1F44D}') || content.includes('good') || content.includes('thanks')) {
      return { feedback: 'positive', context: event };
    }
    if (content.includes('\u{1F44E}') || content.includes('bad') || content.includes('wrong')) {
      return { feedback: 'negative', context: event };
    }

    if (content.includes('no,') || content.includes('actually,') || content.includes('instead,')) {
      return { feedback: 'correction', context: event };
    }
  }

  return null;
}

/**
 * Format rules for injection
 */
function formatRulesForInjection(rules: any[]): string {
  if (!rules || rules.length === 0) {
    return '';
  }

  const lines = ['Learned rules from previous sessions:'];
  for (const rule of rules) {
    if (rule.content) {
      lines.push(`- ${rule.content}`);
    }
  }
  return lines.join('\n');
}

// ============================================================================
// Plugin Definition
// ============================================================================

const plugin: PluginDefinition = {
  id: 'claw-rl',
  name: 'claw-rl Self-Improvement System',
  description: 'Reinforcement learning system for OpenClaw agents (Direct TypeScript)',
  version: '5.0.0',
  kind: 'context-engine',

  configSchema: {
    type: 'object',
    properties: {
      workspaceDir: { type: 'string' },
      autoInject: { type: 'boolean', default: true },
      autoLearn: { type: 'boolean', default: true },
      topK: { type: 'number', default: 10 },
      debug: { type: 'boolean', default: false },
    },
  },

  register(api: OpenClawPluginApi) {
    const config: ClawRLConfig = {
      workspaceDir: (api.pluginConfig?.workspaceDir as string | undefined) || api.config?.workspaceDir,
      autoInject: (api.pluginConfig?.autoInject as boolean | undefined) ?? true,
      autoLearn: (api.pluginConfig?.autoLearn as boolean | undefined) ?? true,
      topK: (api.pluginConfig?.topK as number | undefined) ?? 10,
      debug: (api.pluginConfig?.debug as boolean | undefined) ?? false,
    };

    const bridge = new TsBridge(config, api.logger);
    let currentSessionId: string | undefined;

    // ========================================================================
    // Register Tools
    // ========================================================================

    api.registerTool((_ctx: any) => ({
      name: 'learning_status',
      label: 'Learning Status',
      description: 'Get the current status of the learning system.',
      parameters: {
        type: 'object',
        properties: {},
      },
      execute: async (_toolCallId: string, params: any) => {
        if (!bridge.isReady()) {
          return { error: 'Bridge not initialized' };
        }

        try {
          const result = await bridge.call('learning_status');
          return result;
        } catch (error) {
          api.logger.error('[claw-rl] Status error:', error);
          return { error: (error as Error).message };
        }
      },
    }), { names: ['learning_status'] });

    api.registerTool((_ctx: any) => ({
      name: 'collect_feedback',
      label: 'Collect Feedback',
      description: 'Collect user feedback signal for learning.',
      parameters: {
        type: 'object',
        properties: {
          feedback: { type: 'string', description: 'Feedback type: positive, negative, or correction' },
          context: { type: 'object', description: 'Context of the feedback' },
        },
        required: ['feedback'],
      },
      execute: async (_toolCallId: string, params: any) => {
        if (!bridge.isReady()) {
          return { error: 'Bridge not initialized' };
        }

        try {
          const result = await bridge.call('collect_feedback', params);
          return result;
        } catch (error) {
          api.logger.error('[claw-rl] Collect feedback error:', error);
          return { error: (error as Error).message };
        }
      },
    }), { names: ['collect_feedback'] });

    api.registerTool((_ctx: any) => ({
      name: 'get_learned_rules',
      label: 'Get Learned Rules',
      description: 'Get learned rules for injection into context.',
      parameters: {
        type: 'object',
        properties: {
          top_k: { type: 'number', description: 'Max rules to return', default: config.topK },
          context: { type: 'string', description: 'Context for rule selection' },
        },
      },
      execute: async (_toolCallId: string, params: any) => {
        if (!bridge.isReady()) {
          return { error: 'Bridge not initialized' };
        }

        try {
          const result = await bridge.call('get_learned_rules', params);
          return result;
        } catch (error) {
          api.logger.error('[claw-rl] Get rules error:', error);
          return { error: (error as Error).message };
        }
      },
    }), { names: ['get_learned_rules'] });

    // ========================================================================
    // Register Hooks
    // ========================================================================

    // Auto-inject: inject learned rules before session starts
    if (config.autoInject) {
      api.on('session_start', async (event: any, ctx: any) => {
        currentSessionId = ctx.sessionKey;

        try {
          if (!bridge.isReady()) return;
          const result = await bridge.call('get_rules', {
            top_k: config.topK,
            context: getTextContent(event?.message?.content),
          });

          if (result.rules && result.rules.length > 0) {
            api.logger.info(`[claw-rl] Loaded ${result.rules.length} rules for session`);
          }
        } catch (error) {
          api.logger.error('[claw-rl] Auto-inject error:', error);
        }
      });
    }

    // Auto-learn: collect feedback after messages
    if (config.autoLearn) {
      api.on('message_received', async (event: any, ctx: any) => {
        const feedbackData = extractFeedbackFromEvent(event);

        if (feedbackData) {
          if (!bridge.isReady()) return;
          try {
            await bridge.call('collect_feedback', feedbackData);
          } catch (error) {
            api.logger.error('[claw-rl] Auto-learn error:', error);
          }
        }
      });

      // Process learning at session end
      api.on('session_end', async (event: any, ctx: any) => {
        if (!bridge.isReady()) return;
        try {
          await bridge.call('process_learning');
        } catch (error) {
          api.logger.error('[claw-rl] Process learning error:', error);
        }
      });
    }

    // ========================================================================
    // Lifecycle
    // ========================================================================

    bridge.start().catch((err) => {
      api.logger.error('[claw-rl] Failed to start bridge:', err);
    });

    api.registerService({
      id: 'claw-rl',
      start: async () => {
        api.logger.info('[claw-rl] Service started (direct TS mode)');
      },
      stop: async () => {
        await bridge.stop();
        api.logger.info('[claw-rl] Service stopped');
      },
    });
  },
};

export default plugin;
