/**
 * claw-rl v6.0.0 — ClawSearchCapability unit tests
 */
import { describe, it, expect, beforeEach } from "vitest";
import { ClawSearchCapability } from "../../../../src/implementations/ClawSearchCapability";

describe("ClawSearchCapability", () => {
  let search: ClawSearchCapability;

  beforeEach(() => { search = new ClawSearchCapability(); });

  it("should index a document", async () => {
    const id = await search.index({ id: "doc-1", content: "TypeScript migration guide for claw-rl" });
    expect(id).toBe("doc-1");
  });

  it("should search indexed documents", async () => {
    await search.index({ id: "d1", content: "TypeScript is a typed superset of JavaScript" });
    await search.index({ id: "d2", content: "Python is great for data science" });
    const results = await search.search("TypeScript");
    expect(results.length).toBe(1);
    expect(results[0].documentId).toBe("d1");
  });

  it("should return snippets in results", async () => {
    await search.index({ id: "d1", content: "TypeScript migration is complete" });
    const results = await search.search("migration");
    expect(results[0].snippet).toContain("TypeScript migration is complete");
  });

  it("should provide suggestions", async () => {
    await search.index({ id: "d1", content: "typescript javascript python" });
    const suggestions = await search.suggest("type");
    expect(suggestions).toContain("typescript");
  });

  it("should delete indexed documents", async () => {
    await search.index({ id: "d1", content: "delete me" });
    expect(await search.deleteIndex("d1")).toBe(true);
    const results = await search.search("delete");
    expect(results.length).toBe(0);
  });

  it("should return index stats", async () => {
    await search.index({ id: "d1", content: "one two" });
    await search.index({ id: "d2", content: "three four" });
    const stats = await search.getStats();
    expect(stats.totalDocuments).toBe(2);
  });

  it("should rank results by relevance", async () => {
    await search.index({ id: "d1", content: "TypeScript TypeScript TypeScript" });
    await search.index({ id: "d2", content: "TypeScript" });
    const results = await search.search("TypeScript");
    expect(results[0].documentId).toBe("d1"); // Higher TF
  });

  it("should respect score threshold", async () => {
    await search.index({ id: "d1", content: "TypeScript migration" });
    const results = await search.search("Python", { scoreThreshold: 0.5 });
    expect(results.length).toBe(0);
  });
});
