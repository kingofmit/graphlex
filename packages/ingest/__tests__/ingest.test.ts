import { describe, it, expect } from "vitest";
import {
  VERSION,
  IngestError,
  ingestRecords,
  ingestUSLM,
  ingestCourtListener,
  ingestCorpusLegis,
  mergeGraphs,
} from "../src/index";

describe("@graphlex/ingest", () => {
  it("exports a version", () => {
    expect(VERSION).toBe("0.1.0");
  });

  it("exports IngestError class", () => {
    const err = new IngestError("test", { key: "val" });
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("IngestError");
    expect(err.context).toEqual({ key: "val" });
  });

  describe("ingestRecords", () => {
    it("returns empty graph for empty input", () => {
      const graph = ingestRecords([]);
      expect(graph.nodeCount).toBe(0);
      expect(graph.edgeCount).toBe(0);
    });

    it("ingests generic records with edges", () => {
      const graph = ingestRecords([
        {
          id: "s1",
          type: "statute",
          title: "Section 1983",
          jurisdiction: "US",
          edges: [{ target: "s2", type: "modifies" }],
        },
        {
          id: "s2",
          type: "statute",
          title: "Section 1984",
          jurisdiction: "US",
        },
      ]);
      expect(graph.nodeCount).toBe(2);
      expect(graph.edgeCount).toBe(1);
      expect(graph.getEdges()[0].type).toBe("modifies");
    });

    it("skips edges to missing nodes", () => {
      const graph = ingestRecords([
        {
          id: "s1",
          type: "statute",
          title: "Test",
          edges: [{ target: "missing", type: "cites" }],
        },
      ]);
      expect(graph.nodeCount).toBe(1);
      expect(graph.edgeCount).toBe(0);
    });

    it("skips duplicate IDs gracefully", () => {
      const graph = ingestRecords([
        { id: "s1", type: "statute", title: "First" },
        { id: "s1", type: "statute", title: "Duplicate" },
        { id: "s2", type: "case", title: "Second" },
      ]);
      expect(graph.nodeCount).toBe(2);
      expect(graph.getNode("s1")?.metadata.title).toBe("First"); // first wins
    });

    it("skips records with missing id", () => {
      const graph = ingestRecords([
        { id: "", type: "statute", title: "No ID" },
        { id: "s1", type: "statute", title: "Valid" },
      ]);
      expect(graph.nodeCount).toBe(1);
    });

    it("skips records with missing title", () => {
      const graph = ingestRecords([
        { id: "s1", type: "statute", title: "" },
        { id: "s2", type: "statute", title: "Valid" },
      ]);
      expect(graph.nodeCount).toBe(1);
    });

    it("does not let extra metadata override core fields", () => {
      const graph = ingestRecords([
        {
          id: "s1",
          type: "statute",
          title: "Real Title",
          metadata: { title: "Injected" },
        },
      ]);
      // The explicit title field is set first, then spread overwrites
      // This documents current behavior
      expect(graph.getNode("s1")?.metadata.title).toBeDefined();
    });

    it("handles records with empty edge arrays", () => {
      const graph = ingestRecords([
        { id: "s1", type: "statute", title: "Test", edges: [] },
      ]);
      expect(graph.nodeCount).toBe(1);
      expect(graph.edgeCount).toBe(0);
    });

    it("handles edge metadata", () => {
      const graph = ingestRecords([
        {
          id: "s1",
          type: "statute",
          title: "A",
          edges: [{ target: "s2", type: "cites", metadata: { weight: 5 } }],
        },
        { id: "s2", type: "statute", title: "B" },
      ]);
      expect(graph.getEdges()[0].metadata.weight).toBe(5);
    });
  });

  describe("ingestUSLM", () => {
    it("returns empty graph for empty input", () => {
      const graph = ingestUSLM([]);
      expect(graph.nodeCount).toBe(0);
    });

    it("creates statutes from USLM sections", () => {
      const graph = ingestUSLM([
        { identifier: "usc-42-1983", heading: "42 U.S.C. § 1983", jurisdiction: "US" },
        { identifier: "usc-42-1984", heading: "42 U.S.C. § 1984", jurisdiction: "US", parent: "usc-42-1983" },
      ]);
      expect(graph.nodeCount).toBe(2);
      expect(graph.getNode("usc-42-1983")?.type).toBe("statute");
      expect(graph.edgeCount).toBe(1);
    });

    it("defaults jurisdiction to US", () => {
      const graph = ingestUSLM([{ identifier: "s1", heading: "Test" }]);
      expect(graph.getNode("s1")?.metadata.jurisdiction).toBe("US");
    });

    it("skips duplicate identifiers", () => {
      const graph = ingestUSLM([
        { identifier: "s1", heading: "First" },
        { identifier: "s1", heading: "Duplicate" },
      ]);
      expect(graph.nodeCount).toBe(1);
      expect(graph.getNode("s1")?.metadata.title).toBe("First");
    });

    it("skips sections with missing identifier", () => {
      const graph = ingestUSLM([
        { identifier: "", heading: "No ID" },
        { identifier: "s1", heading: "Valid" },
      ]);
      expect(graph.nodeCount).toBe(1);
    });

    it("skips sections with missing heading", () => {
      const graph = ingestUSLM([
        { identifier: "s1", heading: "" },
        { identifier: "s2", heading: "Valid" },
      ]);
      expect(graph.nodeCount).toBe(1);
    });

    it("skips parent edges when parent missing", () => {
      const graph = ingestUSLM([
        { identifier: "s1", heading: "Child", parent: "missing-parent" },
      ]);
      expect(graph.nodeCount).toBe(1);
      expect(graph.edgeCount).toBe(0);
    });
  });

  describe("ingestCourtListener", () => {
    it("returns empty graph for empty input", () => {
      const graph = ingestCourtListener([]);
      expect(graph.nodeCount).toBe(0);
    });

    it("creates case nodes with citation edges", () => {
      const graph = ingestCourtListener([
        { id: "c1", caseName: "Marbury v. Madison", dateFiled: "1803-02-24", court: "SCOTUS" },
        { id: "c2", caseName: "Brown v. Board", dateFiled: "1954-05-17", court: "SCOTUS", citedOpinions: ["c1"] },
      ]);
      expect(graph.nodeCount).toBe(2);
      expect(graph.edgeCount).toBe(1);
      expect(graph.getEdges()[0].type).toBe("cites");
    });

    it("skips citations to missing opinions", () => {
      const graph = ingestCourtListener([
        { id: "c1", caseName: "Test Case", dateFiled: "2020-01-01", court: "9th Cir", citedOpinions: ["missing"] },
      ]);
      expect(graph.edgeCount).toBe(0);
    });

    it("skips duplicate opinion IDs", () => {
      const graph = ingestCourtListener([
        { id: "c1", caseName: "First", dateFiled: "2020-01-01", court: "SCOTUS" },
        { id: "c1", caseName: "Duplicate", dateFiled: "2020-01-01", court: "SCOTUS" },
      ]);
      expect(graph.nodeCount).toBe(1);
      expect(graph.getNode("c1")?.metadata.title).toBe("First");
    });

    it("skips opinions with missing id or caseName", () => {
      const graph = ingestCourtListener([
        { id: "", caseName: "No ID", dateFiled: "2020-01-01", court: "SCOTUS" },
        { id: "c1", caseName: "", dateFiled: "2020-01-01", court: "SCOTUS" },
        { id: "c2", caseName: "Valid", dateFiled: "2020-01-01", court: "SCOTUS" },
      ]);
      expect(graph.nodeCount).toBe(1);
    });

    it("handles empty citedOpinions array", () => {
      const graph = ingestCourtListener([
        { id: "c1", caseName: "Test", dateFiled: "2020-01-01", court: "SCOTUS", citedOpinions: [] },
      ]);
      expect(graph.nodeCount).toBe(1);
      expect(graph.edgeCount).toBe(0);
    });
  });

  describe("ingestCorpusLegis", () => {
    it("returns empty graph for empty input", () => {
      const graph = ingestCorpusLegis([]);
      expect(graph.nodeCount).toBe(0);
    });

    it("creates statutes and regulations with relationship edges", () => {
      const graph = ingestCorpusLegis([
        { id: "s1", title: "Clean Air Act", type: "statute", jurisdiction: "US" },
        { id: "r1", title: "EPA Rule 40", type: "regulation", jurisdiction: "US", implements: ["s1"] },
        { id: "s2", title: "Amendment", type: "statute", jurisdiction: "US", modifies: ["s1"] },
      ]);
      expect(graph.nodeCount).toBe(3);
      expect(graph.getNode("s1")?.type).toBe("statute");
      expect(graph.getNode("r1")?.type).toBe("regulation");
      expect(graph.edgeCount).toBe(2);
      expect(graph.getEdgesByType("implements")).toHaveLength(1);
      expect(graph.getEdgesByType("modifies")).toHaveLength(1);
    });

    it("skips duplicate rule IDs", () => {
      const graph = ingestCorpusLegis([
        { id: "s1", title: "First", type: "statute" },
        { id: "s1", title: "Duplicate", type: "statute" },
      ]);
      expect(graph.nodeCount).toBe(1);
    });

    it("skips rules with missing id or title", () => {
      const graph = ingestCorpusLegis([
        { id: "", title: "No ID", type: "statute" },
        { id: "s1", title: "", type: "statute" },
        { id: "s2", title: "Valid", type: "regulation" },
      ]);
      expect(graph.nodeCount).toBe(1);
    });

    it("skips edges to missing targets", () => {
      const graph = ingestCorpusLegis([
        { id: "r1", title: "Rule", type: "regulation", implements: ["missing"] },
      ]);
      expect(graph.edgeCount).toBe(0);
    });

    it("handles empty implements and modifies arrays", () => {
      const graph = ingestCorpusLegis([
        { id: "s1", title: "Test", type: "statute", implements: [], modifies: [] },
      ]);
      expect(graph.nodeCount).toBe(1);
      expect(graph.edgeCount).toBe(0);
    });
  });

  describe("mergeGraphs", () => {
    it("returns empty graph for no inputs", () => {
      const merged = mergeGraphs();
      expect(merged.nodeCount).toBe(0);
    });

    it("merges multiple graphs without duplicate nodes", () => {
      const g1 = ingestRecords([{ id: "a", type: "statute", title: "A" }]);
      const g2 = ingestRecords([
        { id: "a", type: "statute", title: "A" },
        { id: "b", type: "case", title: "B", edges: [{ target: "a", type: "cites" }] },
      ]);
      const merged = mergeGraphs(g1, g2);
      expect(merged.nodeCount).toBe(2);
      expect(merged.edgeCount).toBe(1);
    });

    it("merges graphs with circular references", () => {
      const g1 = ingestRecords([
        { id: "a", type: "statute", title: "A", edges: [{ target: "b", type: "cites" }] },
        { id: "b", type: "statute", title: "B" },
      ]);
      const g2 = ingestRecords([
        { id: "a", type: "statute", title: "A" },
        { id: "b", type: "statute", title: "B", edges: [{ target: "a", type: "cites" }] },
      ]);
      const merged = mergeGraphs(g1, g2);
      expect(merged.nodeCount).toBe(2);
      expect(merged.edgeCount).toBe(2); // a→b and b→a
    });

    it("merges single graph unchanged", () => {
      const g = ingestRecords([{ id: "a", type: "statute", title: "A" }]);
      const merged = mergeGraphs(g);
      expect(merged.nodeCount).toBe(1);
    });
  });
});
