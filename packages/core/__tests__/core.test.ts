import { describe, it, expect } from "vitest";
import {
  VERSION,
  LegalGraph,
  createStatute,
  createCase,
  createRegulation,
  createConcept,
  createNode,
} from "../src/index";

describe("@graphlex/core", () => {
  it("exports a version", () => {
    expect(VERSION).toBe("0.1.0");
  });

  describe("node helpers", () => {
    it("creates a statute node", () => {
      const node = createStatute("usc-42-1983", "42 U.S.C. § 1983", { jurisdiction: "US" });
      expect(node.id).toBe("usc-42-1983");
      expect(node.type).toBe("statute");
      expect(node.metadata.title).toBe("42 U.S.C. § 1983");
      expect(node.metadata.jurisdiction).toBe("US");
    });

    it("creates a case node", () => {
      const node = createCase("marbury-v-madison", "Marbury v. Madison");
      expect(node.type).toBe("case");
    });

    it("creates a regulation node", () => {
      const node = createRegulation("cfr-17-240", "17 CFR § 240");
      expect(node.type).toBe("regulation");
    });

    it("creates a concept node", () => {
      const node = createConcept("due-process", "Due Process");
      expect(node.type).toBe("concept");
    });

    it("creates a generic node", () => {
      const node = createNode("test", "statute", "Test Node");
      expect(node.id).toBe("test");
      expect(node.type).toBe("statute");
    });

    it("creates node with all metadata fields", () => {
      const node = createStatute("s1", "Title", {
        jurisdiction: "US",
        date: "2020-01-01",
        url: "https://example.com",
        citation: "42 USC 1983",
      });
      expect(node.metadata.jurisdiction).toBe("US");
      expect(node.metadata.date).toBe("2020-01-01");
      expect(node.metadata.url).toBe("https://example.com");
      expect(node.metadata.citation).toBe("42 USC 1983");
    });

    it("creates node with empty metadata", () => {
      const node = createStatute("s1", "Title");
      expect(node.metadata.title).toBe("Title");
      expect(node.metadata.jurisdiction).toBeUndefined();
    });
  });

  describe("LegalGraph", () => {
    function buildTestGraph(): LegalGraph {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Section 1983", { jurisdiction: "US" }));
      g.addNode(createCase("c1", "Marbury v. Madison", { jurisdiction: "US" }));
      g.addNode(createCase("c2", "Brown v. Board", { jurisdiction: "US" }));
      g.addNode(createRegulation("r1", "17 CFR § 240"));
      g.addEdge("c1", "s1", "interprets");
      g.addEdge("c2", "c1", "cites");
      g.addEdge("r1", "s1", "implements");
      return g;
    }

    it("starts empty", () => {
      const g = new LegalGraph();
      expect(g.nodeCount).toBe(0);
      expect(g.edgeCount).toBe(0);
      expect(g.getNodes()).toEqual([]);
      expect(g.getEdges()).toEqual([]);
    });

    it("adds and retrieves nodes", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Test Statute"));
      expect(g.nodeCount).toBe(1);
      expect(g.getNode("s1")?.metadata.title).toBe("Test Statute");
    });

    it("throws on duplicate node", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Test"));
      expect(() => g.addNode(createStatute("s1", "Dupe"))).toThrow('Node "s1" already exists');
    });

    it("checks node existence", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Test"));
      expect(g.hasNode("s1")).toBe(true);
      expect(g.hasNode("s2")).toBe(false);
    });

    it("returns undefined for missing node", () => {
      const g = new LegalGraph();
      expect(g.getNode("missing")).toBeUndefined();
    });

    it("removes a node and its edges", () => {
      const g = buildTestGraph();
      expect(g.nodeCount).toBe(4);
      g.removeNode("c1");
      expect(g.nodeCount).toBe(3);
      expect(g.hasNode("c1")).toBe(false);
      // Edges connected to c1 should be gone
      expect(g.getEdges().filter((e) => e.source === "c1" || e.target === "c1")).toHaveLength(0);
    });

    it("returns false when removing non-existent node", () => {
      const g = new LegalGraph();
      expect(g.removeNode("nope")).toBe(false);
    });

    it("gets nodes by type", () => {
      const g = buildTestGraph();
      expect(g.getNodesByType("case")).toHaveLength(2);
      expect(g.getNodesByType("statute")).toHaveLength(1);
      expect(g.getNodesByType("concept")).toHaveLength(0);
    });

    it("adds and retrieves edges", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Statute"));
      g.addNode(createCase("c1", "Case"));
      const edge = g.addEdge("c1", "s1", "cites", { weight: 1 });
      expect(g.edgeCount).toBe(1);
      expect(g.getEdge(edge.id)?.type).toBe("cites");
      expect(g.getEdge(edge.id)?.metadata.weight).toBe(1);
    });

    it("throws when edge references missing nodes", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Test"));
      expect(() => g.addEdge("s1", "missing", "cites")).toThrow('Target node "missing" not found');
      expect(() => g.addEdge("missing", "s1", "cites")).toThrow('Source node "missing" not found');
    });

    it("removes edges", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "S"));
      g.addNode(createCase("c1", "C"));
      const edge = g.addEdge("c1", "s1", "cites");
      expect(g.removeEdge(edge.id)).toBe(true);
      expect(g.edgeCount).toBe(0);
      expect(g.removeEdge("nonexistent")).toBe(false);
    });

    it("returns undefined for missing edge", () => {
      const g = new LegalGraph();
      expect(g.getEdge("missing")).toBeUndefined();
    });

    it("gets edges by type", () => {
      const g = buildTestGraph();
      expect(g.getEdgesByType("cites")).toHaveLength(1);
      expect(g.getEdgesByType("implements")).toHaveLength(1);
      expect(g.getEdgesByType("overrules")).toHaveLength(0);
    });

    it("gets outgoing and incoming edges", () => {
      const g = buildTestGraph();
      expect(g.getOutEdges("c1")).toHaveLength(1);
      expect(g.getInEdges("s1")).toHaveLength(2);
      expect(g.getOutEdges("nonexistent")).toHaveLength(0);
      expect(g.getInEdges("nonexistent")).toHaveLength(0);
    });

    it("gets neighbors (bidirectional)", () => {
      const g = buildTestGraph();
      const neighbors = g.getNeighbors("c1");
      const ids = neighbors.map((n) => n.id).sort();
      expect(ids).toEqual(["c2", "s1"]);
    });

    it("returns empty neighbors for isolated node", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Isolated"));
      expect(g.getNeighbors("s1")).toEqual([]);
    });

    // --- Self-edge tests ---

    it("allows self-edges", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Self-ref"));
      const edge = g.addEdge("s1", "s1", "relatedTo");
      expect(g.edgeCount).toBe(1);
      expect(edge.source).toBe("s1");
      expect(edge.target).toBe("s1");
    });

    it("includes self in neighbors with self-edge", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Self-ref"));
      g.addEdge("s1", "s1", "relatedTo");
      const neighbors = g.getNeighbors("s1");
      expect(neighbors).toHaveLength(1);
      expect(neighbors[0].id).toBe("s1");
    });

    it("removes self-edge correctly", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Self-ref"));
      const edge = g.addEdge("s1", "s1", "relatedTo");
      g.removeEdge(edge.id);
      expect(g.edgeCount).toBe(0);
      expect(g.getOutEdges("s1")).toHaveLength(0);
      expect(g.getInEdges("s1")).toHaveLength(0);
    });

    it("cleans up self-edges on node removal", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Self-ref"));
      g.addEdge("s1", "s1", "relatedTo");
      g.removeNode("s1");
      expect(g.nodeCount).toBe(0);
      expect(g.edgeCount).toBe(0);
    });

    // --- Duplicate edge tests ---

    it("allows multiple edges between same nodes", () => {
      const g = new LegalGraph();
      g.addNode(createCase("c1", "Case"));
      g.addNode(createStatute("s1", "Statute"));
      const e1 = g.addEdge("c1", "s1", "cites");
      const e2 = g.addEdge("c1", "s1", "interprets");
      expect(g.edgeCount).toBe(2);
      expect(e1.id).not.toBe(e2.id);
    });

    it("allows duplicate edges of same type (multigraph)", () => {
      const g = new LegalGraph();
      g.addNode(createCase("c1", "Case"));
      g.addNode(createStatute("s1", "Statute"));
      g.addEdge("c1", "s1", "cites", { note: "first" });
      g.addEdge("c1", "s1", "cites", { note: "second" });
      expect(g.edgeCount).toBe(2);
      expect(g.getEdgesByType("cites")).toHaveLength(2);
    });

    // --- Subgraph tests ---

    it("creates a subgraph", () => {
      const g = buildTestGraph();
      const sub = g.subgraph(["c1", "s1"]);
      expect(sub.nodeCount).toBe(2);
      expect(sub.edgeCount).toBe(1);
      expect(sub.getEdges()[0].type).toBe("interprets");
    });

    it("creates empty subgraph from empty ids", () => {
      const g = buildTestGraph();
      const sub = g.subgraph([]);
      expect(sub.nodeCount).toBe(0);
      expect(sub.edgeCount).toBe(0);
    });

    it("skips missing ids in subgraph", () => {
      const g = buildTestGraph();
      const sub = g.subgraph(["c1", "missing"]);
      expect(sub.nodeCount).toBe(1);
    });

    // --- Serialization tests ---

    it("serializes to/from JSON", () => {
      const g = buildTestGraph();
      const json = g.toJSON();
      expect(json.nodes).toHaveLength(4);
      expect(json.edges).toHaveLength(3);

      const restored = LegalGraph.fromJSON(json);
      expect(restored.nodeCount).toBe(4);
      expect(restored.edgeCount).toBe(3);
    });

    it("serializes empty graph", () => {
      const g = new LegalGraph();
      const json = g.toJSON();
      expect(json.nodes).toHaveLength(0);
      expect(json.edges).toHaveLength(0);

      const restored = LegalGraph.fromJSON(json);
      expect(restored.nodeCount).toBe(0);
    });

    it("preserves metadata through serialization", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Test", { jurisdiction: "US", date: "2020-01-01" }));
      const restored = LegalGraph.fromJSON(g.toJSON());
      expect(restored.getNode("s1")?.metadata.jurisdiction).toBe("US");
      expect(restored.getNode("s1")?.metadata.date).toBe("2020-01-01");
    });
  });
});
