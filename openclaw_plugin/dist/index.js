"use strict";
/**
 * claw-rl Plugin for OpenClaw (modern definePluginEntry interface)
 *
 * Architecture: Direct TypeScript (no Python subprocess)
 * - Plugin imports RuleEngine directly
 * - Zero subprocess overhead
 * - Minimal latency
 *
 * @packageDocumentation
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.__resetForTests = __resetForTests;
exports.toToolResult = toToolResult;
exports.registerTools = registerTools;
const typebox_1 = require("@sinclair/typebox");
const plugin_entry_1 = require("openclaw/plugin-sdk/plugin-entry");
const rule_engine_js_1 = require("../../dist/rules/rule_engine.js");
// v6.8.3: startup instrumentation — the host logs module preparation time;
// this marker makes the plugin-side share visible in the gateway log.
const MODULE_LOAD_STARTED_AT = Date.now();
// Lazy shared engine instance, used by both tools and hooks.
let engine = null;
let engineOptions = {};
function getEngine() {
    if (!engine)
        engine = new rule_engine_js_1.RuleEngine(engineOptions);
    return engine;
}
/**
 * Test-only: reset the shared engine singleton so each test starts clean.
 */
function __resetForTests() {
    engine = null;
    engineOptions = {};
}
/**
 * OpenClaw 2026.11.5 validates every plugin tool result as MCP content blocks:
 * `result.content` MUST be an array. Bare execute() returns are dropped by the
 * marshaller (the session sees `content: undefined`), so every path returns
 * this envelope — same contract as claw-mem's `toToolResult()`.
 */
function toToolResult(payload) {
    return {
        content: [{ type: "text", text: JSON.stringify(payload ?? {}) }],
    };
}
// ============================================================================
// Helper Functions
// ============================================================================
/**
 * Safely extract text content from a message content field.
 * OpenClaw content can be a plain string or array of content blocks.
 */
function getTextContent(content) {
    if (typeof content === "string")
        return content;
    if (Array.isArray(content)) {
        return content
            .filter((block) => block?.type === "text" && typeof block.text === "string")
            .map((block) => block.text)
            .join(" ");
    }
    return "";
}
/**
 * Read the user text out of a hook event.
 *
 * OpenClaw 2026.11.13 defines `PluginHookMessageReceivedEvent` as a flat
 * object: `{ content, from, ... }` (see PluginHookInboundMessageFacts).
 * Older/embedded shapes nested it as `{ message: { content } }`. Read the
 * official field first and keep the nested path only as a fallback.
 */
function getEventText(event) {
    const flat = getTextContent(event?.content);
    if (flat)
        return flat;
    return getTextContent(event?.message?.content);
}
/**
 * Extract feedback from event
 */
function extractFeedbackFromEvent(event) {
    const textContent = getEventText(event);
    if (!textContent)
        return null;
    const content = textContent.toLowerCase();
    if (content.includes("\u{1F44D}") || content.includes("good") || content.includes("thanks")) {
        return { feedback: "positive", context: event };
    }
    if (content.includes("\u{1F44E}") || content.includes("bad") || content.includes("wrong")) {
        return { feedback: "negative", context: event };
    }
    if (content.includes("no,") || content.includes("actually,") || content.includes("instead,")) {
        return { feedback: "correction", context: event };
    }
    return null;
}
/**
 * Registers the RL tools on the given plugin API.
 * Extracted so tests can drive registration with a mock API.
 */
function registerTools(api) {
    api.registerTool({
        name: "rl_learning_status",
        description: "Get the current RL learning system status",
        parameters: typebox_1.Type.Object({}),
        async execute() {
            return toToolResult(getEngine().state);
        },
    });
    api.registerTool({
        name: "rl_get_learned_rules",
        description: "Get learned rules for context injection",
        parameters: typebox_1.Type.Object({
            top_k: typebox_1.Type.Optional(typebox_1.Type.Number({ description: "Max rules to return (default 10)" })),
            context: typebox_1.Type.Optional(typebox_1.Type.String({ description: "Context to rank rules against" })),
        }),
        async execute(_id, params) {
            const topK = params?.top_k ?? 10;
            const context = params?.context ? { context: params.context } : undefined;
            return toToolResult(getEngine().getLearnedRules(topK, context));
        },
    });
    api.registerTool({
        name: "rl_apply_policy",
        description: "Suggest the best policy/action for a given task",
        parameters: typebox_1.Type.Object({
            task: typebox_1.Type.String({ description: "Task to apply policy to" }),
        }),
        async execute(_id, params) {
            return toToolResult(getEngine().suggest(params.task));
        },
    });
}
exports.default = (0, plugin_entry_1.definePluginEntry)({
    id: "claw-rl",
    name: "claw-rl Self-Improvement System",
    description: "Reinforcement learning system for OpenClaw agents (Direct TypeScript)",
    register(api) {
        try {
            api.logger?.info?.(`[claw-rl] entry loaded in ${Date.now() - MODULE_LOAD_STARTED_AT}ms (dist entry)`);
        }
        catch {
            // Logging must never block registration.
        }
        const config = {
            workspaceDir: api.pluginConfig?.workspaceDir ?? api.config?.workspaceDir,
            autoInject: api.pluginConfig?.autoInject ?? true,
            autoLearn: api.pluginConfig?.autoLearn ?? true,
            topK: api.pluginConfig?.topK ?? 10,
            debug: api.pluginConfig?.debug ?? false,
        };
        // Hand the configured workspace to the engine so learned rules survive
        // restarts. The engine is a lazy singleton, so this must happen before
        // any tool or hook calls getEngine().
        engineOptions = {
            workspaceDir: config.workspaceDir,
            onWarn: (message) => {
                // A throwing logger must never break feedback collection.
                try {
                    api.logger?.warn?.(message);
                }
                catch {
                    // ignore
                }
            },
        };
        registerTools(api);
        // ========================================================================
        // Hooks
        // ========================================================================
        // Auto-inject: load learned rules before session starts
        if (config.autoInject) {
            api.on("session_start", async (event, ctx) => {
                try {
                    const rules = getEngine().getLearnedRules(config.topK, {
                        context: getEventText(event),
                    });
                    if (rules.length > 0) {
                        api.logger.info(`[claw-rl] Loaded ${rules.length} rules for session`);
                    }
                }
                catch (error) {
                    api.logger.error("[claw-rl] Auto-inject error:", error);
                }
            });
        }
        // Auto-learn: collect feedback from user messages
        if (config.autoLearn) {
            api.on("message_received", async (event, ctx) => {
                const feedbackData = extractFeedbackFromEvent(event);
                if (!feedbackData)
                    return;
                try {
                    const task = getEventText(event) || feedbackData.feedback;
                    const feedback = {
                        task,
                        result: feedbackData.feedback,
                        success: feedbackData.feedback === "positive",
                        tool: event?.tool ?? event?.metadata?.tool,
                    };
                    getEngine().collectFeedback(feedback);
                }
                catch (error) {
                    api.logger.error("[claw-rl] Auto-learn error:", error);
                }
            });
            // Learning is inline; no batch processing needed at session end
            api.on("session_end", async (event, ctx) => {
                try {
                    api.logger.info("[claw-rl] Session end; learning is inline");
                }
                catch (error) {
                    api.logger.error("[claw-rl] Session end error:", error);
                }
            });
        }
        // ========================================================================
        // Lifecycle
        // ========================================================================
        api.registerService({
            id: "claw-rl",
            start: async () => {
                api.logger.info("[claw-rl] Service started (direct TS mode)");
            },
            stop: async () => { },
        });
    },
});
//# sourceMappingURL=index.js.map