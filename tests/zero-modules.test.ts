/**
 * claw-rl — coverage for previously-untested small modules (v2-COVERAGE)
 */
import { describe, it, expect } from "vitest";
import { RuleCompiler } from "../src/rules/compiler.js";
import { RuleMatcher } from "../src/rules/matcher.js";
import { RulePriority } from "../src/rules/priority.js";
import {
  RuleGenerator,
  RuleValidatorV2,
  RuleStore,
  RuleVersioner,
} from "../src/rules/rule_generator.js";
import { RuleValidator } from "../src/rules/validator.js";
import { PortabilityExporter } from "../src/portability/exporter.js";
import { PortabilityImporter, PortabilityConverter } from "../src/portability/importer.js";
import { PortabilityMapper } from "../src/portability/mapper.js";
import { PortabilityValidator } from "../src/portability/validator.js";
import { ParetoFrontier } from "../src/pareto/frontier.js";
import { ParetoObjective } from "../src/pareto/objective.js";
import { ParetoSelector } from "../src/pareto/selector.js";
import { ParetoVisualizer } from "../src/pareto/visualizer.js";
import { ParetoScorer } from "../src/pareto/scorer.js";
import { MuseBoundary } from "../src/muse/boundary.js";
import { MuseEstimator } from "../src/muse/estimator.js";
import { clamp, normalize } from "../src/muse/helper.js";
import { ModelAdapter, MemoryConsolidator } from "../src/adapters/adapter.js";
import { ModelAdapterV2, EnvAdapter, CacheAdapter, LoggerAdapter } from "../src/adapters/index.js";
import { BridgeAdapter } from "../src/adapters/bridge.js";
import { ProviderRegistry } from "../src/adapters/provider.js";
import { StrategyAdapter } from "../src/adapters/strategy.js";

describe("rules extensions", () => {
  it("RuleCompiler compiles all operators", () => {
    const compile = new RuleCompiler().compile([
      { field: "tool", operator: "eq", value: "bash" },
      { field: "count", operator: "gt", value: 2 },
      { field: "limit", operator: "lt", value: 10 },
      { field: "name", operator: "contains", value: "sec" },
    ]);
    expect(compile({ tool: "bash", count: 3, limit: 5, name: "secret" })).toBe(true);
    expect(compile({ tool: "bash", count: 1, limit: 5, name: "secret" })).toBe(false);
    expect(compile({ missing: true })).toBe(false);
  });

  it("RuleCompiler rejects unknown operators", () => {
    const compile = new RuleCompiler().compile([
      { field: "x", operator: "weird" as never, value: 1 },
    ]);
    expect(compile({ x: 1 })).toBe(false);
  });

  it("RuleMatcher matches first rule or all", () => {
    const m = new RuleMatcher();
    m.add("r1", (ctx) => ctx.level === "high", "block");
    m.add("r2", () => true, "log");
    expect(m.match({ level: "high" })).toBe("block");
    expect(m.match({ level: "low" })).toBe("log");
    expect(m.matchAll({ level: "high" })).toEqual(["block", "log"]);
    const empty = new RuleMatcher();
    expect(empty.match({})).toBeNull();
    expect(empty.matchAll({})).toEqual([]);
  });

  it("RulePriority resolves in priority order", () => {
    const rp = new RulePriority();
    rp.set("a", 1);
    rp.set("b", 5);
    rp.set("a", 9); // update existing re-sorts
    const actions = new Map([
      ["b", () => "B"],
      ["a", () => "A"],
    ]);
    expect(rp.resolve({}, actions)).toBe("A");
    const none = new RulePriority();
    expect(none.resolve({}, new Map())).toBeNull();
  });

  it("RuleGenerator builds rule text", () => {
    expect(new RuleGenerator().generate(["a", "b"], "act")).toEqual({
      rule: "IF a AND b THEN act",
    });
  });

  it("RuleValidatorV2 checks IF/THEN", () => {
    expect(new RuleValidatorV2().validate("IF x THEN y")).toBe(true);
    expect(new RuleValidatorV2().validate("x y")).toBe(false);
  });

  it("RuleStore set/get", () => {
    const s = new RuleStore();
    s.set("k", "v");
    expect(s.get("k")).toBe("v");
    expect(s.get("nope")).toBeUndefined();
  });

  it("RuleVersioner bumps per id", () => {
    const v = new RuleVersioner();
    expect(v.bump("r1")).toBe(1);
    expect(v.bump("r1")).toBe(2);
  });

  it("RuleValidator validates and tests conditions", () => {
    const v = new RuleValidator();
    expect(v.validate("ctx.count > 1")).toEqual({ valid: true });
    expect(v.validate("ctx.count >")).toHaveProperty("valid", false);
    expect(v.test("ctx.count > 1", { count: 5 })).toBe(true);
    expect(v.test("ctx.count > 1", { count: 0 })).toBe(false);
    expect(v.test("!!!broken", {})).toBe(false);
  });
});

describe("portability", () => {
  it("exporter serializes with rounded confidence", () => {
    const exp = new PortabilityExporter();
    const out = exp.export("code", [{ id: "r1", condition: "x", action: "y", confidence: 0.666 }]);
    const parsed = JSON.parse(out);
    expect(parsed.domain).toBe("code");
    expect(parsed.rules[0].confidence).toBe(0.67);
    const imported = exp.import(out);
    expect(imported).toHaveLength(1);
    expect(exp.import("not json")).toEqual([]);
  });

  it("importer assigns ids and converter replaces tokens", () => {
    const imp = new PortabilityImporter();
    const rules = imp.import([{ condition: "c", action: "a" }], "sec");
    expect(rules[0]).toMatchObject({ id: "imp-sec-0", domain: "sec" });
    expect(new PortabilityConverter().convert("old", "new", "run old tool")).toBe("run new tool");
  });

  it("mapper maps known domains, falls back with low confidence", () => {
    const m = new PortabilityMapper();
    expect(m.map("test", "code")).toEqual({ action: "write tests", confidence: 0.7 });
    expect(m.map("unknown", "code")).toEqual({ action: "unknown", confidence: 0.3 });
  });

  it("validator computes schema overlap", () => {
    const v = new PortabilityValidator();
    expect(v.validate({ a: 1, b: 2 }, { a: 1, c: 3 })).toEqual({ compatible: true, score: 0.5 });
    expect(v.validate({ a: 1 }, { b: 2 })).toEqual({ compatible: false, score: 0 });
    expect(v.validate({}, {})).toEqual({ compatible: false, score: 0 });
  });
});

describe("pareto", () => {
  it("frontier keeps only non-dominated points", () => {
    const f = new ParetoFrontier();
    expect(f.size).toBe(0);
    expect(f.add({ x: 10, y: 1, id: "a", metadata: {} })).toBe(true);
    expect(f.add({ x: 5, y: 5, id: "b", metadata: {} })).toBe(true);
    expect(f.add({ x: 3, y: 3, id: "c", metadata: {} })).toBe(false); // dominated by b
    expect(f.add({ x: 20, y: 0.5, id: "d", metadata: {} })).toBe(true); // x is max, so keeps a (a.y < d.y)
    expect(f.add({ x: 15, y: 1.5, id: "e", metadata: {} })).toBe(true); // dominates a
    const frontier = f.frontier();
    expect(frontier.map((p) => p.id)).toEqual(["d", "e", "b"]);
    expect(f.closestTo(6, 6)?.id).toBe("b");
    expect(f.size).toBe(3);
    f.reset();
    expect(f.size).toBe(0);
    expect(f.closestTo(1, 1)).toBeNull();
  });

  it("objective scores with minimize weights", () => {
    const o = new ParetoObjective();
    o.add("perf");
    o.add("cost", 2, true);
    expect(o.score({ perf: 10, cost: 5 })).toBe(0);
    expect(o.score({ cost: 5 })).toBe(-10);
  });

  it("selector takes top-k by score", () => {
    const s = new ParetoSelector();
    const items = [{ score: 1 }, { score: 3 }, { score: 2 }];
    expect(s.select(items, 2)).toEqual([{ score: 3 }, { score: 2 }]);
    expect(s.select(items)).toHaveLength(3);
  });

  it("visualizer renders labels and scorer normalizes", () => {
    expect(new ParetoVisualizer().plot([{ x: 1, y: 2, label: "p" }])).toContain("p: (1, 2)");
    const scored = new ParetoScorer().score([
      { value: 10, cost: 1 },
      { value: 5, cost: 5 },
    ]);
    expect(scored[0].score).toBeGreaterThan(scored[1].score);
  });
});

describe("muse", () => {
  it("boundary checks threshold", () => {
    const b = new MuseBoundary();
    expect(b.check(0.8)).toEqual({ passed: true, reason: "above threshold" });
    expect(b.check(0.2).passed).toBe(false);
    expect(new MuseBoundary(0.9).check(0.8).passed).toBe(false);
  });

  it("estimator computes surprisal/novelty and clamps history", () => {
    const e = new MuseEstimator();
    const first = e.estimate(1);
    expect(first.compositeScore).toBeGreaterThanOrEqual(0);
    e.estimate(2);
    e.estimate(3);
    const out = e.estimate(100); // outlier → high surprisal
    expect(out.surprisal).toBeGreaterThan(0);
    expect(out.novelty).toBeGreaterThanOrEqual(0);
    expect(out.learningPotential).toBeLessThanOrEqual(1);
    for (let i = 0; i < 150; i++) e.estimate(i);
    e.reset();
    expect(e.estimate(1).compositeScore).toBeGreaterThanOrEqual(0);
  });

  it("helper clamp and normalize", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.5, 0, 1)).toBe(0.5);
    expect(normalize([1, 3])).toEqual([0.25, 0.75]);
    expect(normalize([])).toEqual([]);
  });
});

describe("adapters", () => {
  it("ModelAdapter builds requests and extracts responses", () => {
    const a = new ModelAdapter({ modelName: "claude" });
    expect(a.model).toBe("claude");
    const req = JSON.parse(a.buildRequest([{ role: "user", content: "hi" }]));
    expect(req.max_tokens).toBe(4096);
    const json = JSON.stringify({ choices: [{ message: { content: "answer" } }] });
    expect(a.extractResponse(json)).toBe("answer");
    expect(a.extractResponse(JSON.stringify({ text: "t" }))).toBe("t");
    expect(a.extractResponse("plain")).toBe("plain");
  });

  it("MemoryConsolidator merges similar memories", () => {
    const m = new MemoryConsolidator();
    expect(m.consolidate([{ id: "a", content: "x" }])).toBeNull();
    const out = m.consolidate([
      { id: "a", content: "x" },
      { id: "b", content: "y" },
    ]);
    expect(out?.content).toContain("x");
    expect(out?.sources).toEqual(["a", "b"]);
    expect(m.recent()).toHaveLength(1);
    expect(m.recent(0)).toHaveLength(1);
  });

  it("ModelAdapterV2 formats messages", () => {
    expect(new ModelAdapterV2("m").format([{ role: "user", content: "c" }]).model).toBe("m");
  });

  it("EnvAdapter reads env with fallback", () => {
    expect(new EnvAdapter().get("__NOT_SET__", "fb")).toBe("fb");
    process.env.__TEST_KEY__ = "v";
    expect(new EnvAdapter().get("__TEST_KEY__")).toBe("v");
    delete process.env.__TEST_KEY__;
  });

  it("CacheAdapter get/set", () => {
    const c = new CacheAdapter();
    c.set("k", 42);
    expect(c.get<number>("k")).toBe(42);
    expect(c.get("missing")).toBeUndefined();
  });

  it("LoggerAdapter logs", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    new LoggerAdapter().log("info", "msg");
    expect(spy).toHaveBeenCalledWith("[info] msg");
    spy.mockRestore();
  });

  it("BridgeAdapter registers and calls", async () => {
    const b = new BridgeAdapter();
    b.register("ping", async () => "pong");
    expect(b.list()).toEqual(["ping"]);
    expect(await b.call("ping", {})).toBe("pong");
    await expect(b.call("nope", {})).rejects.toThrow("Unknown method");
  });

  it("ProviderRegistry registers, lists and finds by capability", () => {
    const r = new ProviderRegistry();
    r.register({ name: "p1", version: "1", capabilities: ["a", "b"] });
    expect(r.get("p1")?.version).toBe("1");
    expect(r.get("missing")).toBeUndefined();
    expect(r.list()).toHaveLength(1);
    expect(r.findCapable("a")).toHaveLength(1);
    expect(r.findCapable("z")).toHaveLength(0);
  });

  it("StrategyAdapter selects by weight", () => {
    const s = new StrategyAdapter();
    expect(s.select()).toBeNull();
    s.register("fast", 1);
    s.register("slow", 1);
    expect(["fast", "slow"]).toContain(s.select());
  });
});
