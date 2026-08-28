// Copyright 2026 OpenSourceClaw Contributors
import { describe, it, expect } from "vitest";
import {
  TemporalPatternRecognizer,
  TemporalPatternType,
  TimeWindow,
  TemporalPattern,
} from "../src/pattern/temporal";
import {
  BehavioralPatternClusterer,
  BehaviorType,
  BehaviorFeature,
  BehaviorCluster,
} from "../src/pattern/behavioral";
import {
  ContextualAssociationAnalyzer,
  ContextType,
  Context,
  AssociationType,
} from "../src/pattern/contextual";
import {
  AnomalyDetector,
  AnomalySeverity,
  AnomalyCategory,
  AnomalyScore,
} from "../src/pattern/anomaly";
import { PatternRecognitionEngine, PatternType } from "../src/pattern/engine";

describe("TimeWindow", () => {
  it("computes duration in seconds", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    const end = new Date("2026-01-01T02:00:00Z");
    const window = new TimeWindow(start, end);
    expect(window.duration()).toBe(7200);
  });

  it("checks containment", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    const end = new Date("2026-01-01T01:00:00Z");
    const window = new TimeWindow(start, end);
    expect(window.contains(new Date("2026-01-01T00:30:00Z"))).toBe(true);
    expect(window.contains(new Date("2025-12-31T23:30:00Z"))).toBe(false);
    expect(window.contains(new Date("2026-01-01T01:30:00Z"))).toBe(false);
  });

  it("serializes to dict", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    const end = new Date("2026-01-01T01:00:00Z");
    const d = new TimeWindow(start, end).to_dict();
    expect(d.duration_seconds).toBe(3600);
    expect(d.start).toBe(start.toISOString());
  });
});

describe("TemporalPattern", () => {
  it("flags significance", () => {
    const w = new TimeWindow(new Date(), new Date());
    const p = new TemporalPattern("t1", TemporalPatternType.PERIODIC, w, 0.85, 5);
    expect(p.is_significant()).toBe(true);
    const q = new TemporalPattern("t2", TemporalPatternType.PERIODIC, w, 0.5, 2);
    expect(q.is_significant()).toBe(false);
  });
});

describe("TemporalPatternRecognizer", () => {
  it("recognizes periodic daily patterns", () => {
    const rec = new TemporalPatternRecognizer({ min_frequency: 3 });
    const memories = [];
    for (let i = 0; i < 5; i++) {
      memories.push({ id: `m${i}`, timestamp: new Date(`2026-01-0${i + 1}T09:00:00Z`), content: "work" });
    }
    const patterns = rec.recognize(memories, [TemporalPatternType.PERIODIC]);
    expect(patterns.length).toBeGreaterThan(0);
    expect(patterns.every((p) => p.pattern_type === TemporalPatternType.PERIODIC)).toBe(true);
  });

  it("recognizes trending patterns", () => {
    const rec = new TemporalPatternRecognizer({ min_frequency: 3, window_size_seconds: 3600 });
    const memories = [];
    // 6 memories spread, two windows with increasing density
    const stamps = [
      "2026-01-01T00:00:00Z",
      "2026-01-01T00:30:00Z",
      "2026-01-01T01:00:00Z",
      "2026-01-01T05:00:00Z",
      "2026-01-01T05:30:00Z",
      "2026-01-01T06:00:00Z",
    ];
    stamps.forEach((s, i) => memories.push({ id: `m${i}`, timestamp: new Date(s), content: `c${i}` }));
    const patterns = rec.recognize(memories, [TemporalPatternType.TRENDING]);
    expect(patterns.length).toBeGreaterThan(0);
  });

  it("returns empty on insufficient data", () => {
    const rec = new TemporalPatternRecognizer();
    const patterns = rec.recognize([{ id: "m1", timestamp: new Date(), content: "a" }]);
    expect(patterns).toEqual([]);
  });
});

describe("BehaviorFeature & BehaviorCluster", () => {
  it("serializes features", () => {
    const f = new BehaviorFeature("f1", "content", 100, { word_count: 20 });
    expect(f.to_dict().feature_value).toBe(100);
  });

  it("checks cluster significance", () => {
    const c = new BehaviorCluster("c1", BehaviorType.INTERACTION, ["a", "b", "c"], [100], 0.8, 0.6);
    expect(c.is_significant()).toBe(true);
    const c2 = new BehaviorCluster("c2", BehaviorType.INTERACTION, ["a"], [100], 0.2, 0.6);
    expect(c2.is_significant()).toBe(false);
  });
});

describe("BehavioralPatternClusterer", () => {
  it("clusters behaviors by content length", () => {
    const clusterer = new BehavioralPatternClusterer({ min_cluster_size: 3 });
    const memories = [
      { id: "b1", behavior: "command", content: "x".repeat(50) },
      { id: "b2", behavior: "command", content: "x".repeat(60) },
      { id: "b3", behavior: "command", content: "x".repeat(70) },
    ];
    const patterns = clusterer.cluster(memories);
    expect(patterns.length).toBeGreaterThan(0);
    expect(patterns[0].clusters.length).toBeGreaterThan(0);
  });

  it("returns empty below cluster size", () => {
    const clusterer = new BehavioralPatternClusterer({ min_cluster_size: 3 });
    const patterns = clusterer.cluster([{ id: "b1", behavior: "command", content: "a" }]);
    expect(patterns).toEqual([]);
  });
});

describe("Context & ContextualAssociationAnalyzer", () => {
  it("matches contexts", () => {
    const c1 = new Context("c1", ContextType.TIME, "morning", 0.9);
    const c2 = new Context("c2", ContextType.TIME, "morning", 0.9);
    const c3 = new Context("c3", ContextType.TIME, "evening", 0.9);
    expect(c1.matches(c2)).toBe(true);
    expect(c1.matches(c3)).toBe(false);
  });

  it("analyzes contextual associations", () => {
    const analyzer = new ContextualAssociationAnalyzer({ min_frequency: 3 });
    const memories = [];
    for (let i = 0; i < 5; i++) {
      memories.push({ id: `m${i}`, behavior: "work", context: { time: "morning" } });
    }
    const patterns = analyzer.analyze(memories);
    expect(patterns.length).toBeGreaterThan(0);
    expect(patterns[0].associations.length).toBeGreaterThan(0);
  });

  it("finds causal relationships", () => {
    const analyzer = new ContextualAssociationAnalyzer({ min_frequency: 3 });
    const memories = [];
    for (let i = 0; i < 4; i++) {
      memories.push({ id: `a${i}`, behavior: "query", timestamp: new Date(2026, 0, 1, i, 0, 0) });
      memories.push({ id: `b${i}`, behavior: "command", timestamp: new Date(2026, 0, 1, i, 0, 1) });
    }
    const rules = analyzer.find_causal_relationships(memories);
    expect(rules.length).toBeGreaterThan(0);
    expect(rules[0].association_type).toBe(AssociationType.CAUSAL);
  });
});

describe("AnomalyDetector", () => {
  it("detects statistical outliers", () => {
    const detector = new AnomalyDetector({ min_samples: 5 });
    const memories = [
      { id: "m1", value: 10 },
      { id: "m2", value: 12 },
      { id: "m3", value: 11 },
      { id: "m4", value: 13 },
      { id: "m5", value: 100 },
    ];
    const alerts = detector.detect(memories, ["statistical"]);
    expect(alerts.length).toBeGreaterThan(0);
  });

  it("respects resolve_alert", () => {
    const detector = new AnomalyDetector({ min_samples: 5 });
    const memories = [
      { id: "m1", value: 10 },
      { id: "m2", value: 12 },
      { id: "m3", value: 11 },
      { id: "m4", value: 13 },
      { id: "m5", value: 100 },
    ];
    detector.detect(memories, ["statistical"]);
    const alerts = detector.get_alerts(true);
    expect(alerts.length).toBeGreaterThan(0);
    const id = alerts[0].alert_id;
    expect(detector.resolve_alert(id)).toBe(true);
    expect(detector.resolve_alert("nope")).toBe(false);
  });
});

describe("AnomalyScore", () => {
  it("computes is_anomaly", () => {
    const s = new AnomalyScore(0.9, AnomalyCategory.STATISTICAL, AnomalySeverity.HIGH, "x");
    expect(s.is_anomaly()).toBe(true);
    const low = new AnomalyScore(0.3, AnomalyCategory.STATISTICAL, AnomalySeverity.LOW, "x");
    expect(low.is_anomaly()).toBe(false);
  });
});

describe("PatternRecognitionEngine", () => {
  it("runs all recognizers", () => {
    const engine = new PatternRecognitionEngine();
    const memories = [];
    for (let i = 0; i < 6; i++) {
      memories.push({
        id: `m${i}`,
        timestamp: new Date(2026, 0, 1, i, 0, 0),
        content: `item-${i}`,
        behavior: "command",
        value: i < 5 ? 10 : 100,
      });
    }
    const result = engine.recognize(memories);
    expect(result.temporal).toBeDefined();
    expect(result.behavioral).toBeDefined();
    expect(result.contextual).toBeDefined();
    expect(result.anomaly.length).toBeGreaterThan(0);
  });

  it("respects type filter", () => {
    const engine = new PatternRecognitionEngine();
    const result = engine.recognize([{ id: "m1", value: 1, timestamp: new Date(), content: "x" }], [
      PatternType.ANOMALY,
    ]);
    expect(result.temporal).toEqual([]);
    expect(result.behavioral).toEqual([]);
    expect(result.contextual).toEqual([]);
  });
});
