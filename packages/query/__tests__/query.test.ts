import { describe, it, expect } from "vitest";
import {
  LegalGraph,
  createStatute,
  createCase,
  createRegulation,
  createConcept,
} from "@graphlex/core";
import {
  VERSION,
  traverse,
  findPaths,
  shortestPath,
  query,
  citationChain,
  authorityAnalysis,
} from "../src/index";

function buildGraph(): LegalGraph {
  const g = new LegalGraph();
  g.addNode(createStatute("s1", "Section 1983", { jurisdiction: "US", date: "1871-04-20" }));
  g.addNode(createCase("c1", "Marbury v. Madison", { jurisdiction: "US", date: "1803-02-24" }));
  g.addNode(createCase("c2", "Brown v. Board", { jurisdiction: "US", date: "1954-05-17" }));
  g.addNode(createCase("c3", "Miranda v. Arizona", { jurisdiction: "US", date: "1966-06-13" }));
  g.addNode(createRegulation("r1", "17 CFR § 240", { jurisdiction: "US" }));
  g.addNode(createConcept("dp", "Due Process", { jurisdiction: "US" }));

  g.addEdge("c1", "s1", "interprets");
  g.addEdge("c2", "c1", "cites");
  g.addEdge("c3", "c1", "cites");
  g.addEdge("c3", "c2", "cites");
  g.addEdge("r1", "s1", "implements");
  g.addEdge("c2", "dp", "interprets");
  return g;
}

function emptyGraph(): LegalGraph {
  return new LegalGraph();
}

function graphWithSelfLoop(): LegalGraph {
  const g = new LegalGraph();
  g.addNode(createStatute("s1", "Self-referencing statute"));
  g.addNode(createCase("c1", "Case"));
  g.addEdge("s1", "s1", "relatedTo");
  g.addEdge("c1", "s1", "cites");
  return g;
}

describe("@graphlex/query", () => {
  it("exports a version", () => {
    expect(VERSION).toBe("0.1.0");
  });

  describe("traverse", () => {
    it("performs BFS from a node", () => {
      const g = buildGraph();
      const results = traverse(g, "c3", { order: "bfs" });
      expect(results[0].node.id).toBe("c3");
      expect(results[0].depth).toBe(0);
      expect(results.length).toBeGreaterThan(1);
    });

    it("performs DFS from a node", () => {
      const g = buildGraph();
      const results = traverse(g, "c3", { order: "dfs" });
      expect(results[0].node.id).toBe("c3");
    });

    it("respects maxDepth", () => {
      const g = buildGraph();
      const results = traverse(g, "c3", { maxDepth: 1 });
      expect(results.every((r) => r.depth <= 1)).toBe(true);
    });

    it("filters by edge type", () => {
      const g = buildGraph();
      const results = traverse(g, "c3", {
        edgeFilter: (e) => e.type === "cites",
      });
      const ids = results.map((r) => r.node.id);
      expect(ids).toContain("c1");
      expect(ids).toContain("c2");
      expect(ids).not.toContain("s1");
    });

    it("traverses in both directions", () => {
      const g = buildGraph();
      const results = traverse(g, "c1", { direction: "both" });
      const ids = results.map((r) => r.node.id);
      expect(ids).toContain("c2");
      expect(ids).toContain("c3");
      expect(ids).toContain("s1");
    });

    it("traverses incoming edges only", () => {
      const g = buildGraph();
      const results = traverse(g, "s1", { direction: "in" });
      const ids = results.map((r) => r.node.id);
      expect(ids).toContain("s1");
      expect(ids).toContain("c1"); // c1 interprets s1
      expect(ids).toContain("r1"); // r1 implements s1
    });

    it("returns empty for missing start node", () => {
      const g = buildGraph();
      expect(traverse(g, "missing")).toEqual([]);
    });

    it("handles empty graph", () => {
      expect(traverse(emptyGraph(), "anything")).toEqual([]);
    });

    it("handles self-loop without infinite loop", () => {
      const g = graphWithSelfLoop();
      const results = traverse(g, "s1");
      // Should visit s1 once, not loop forever
      expect(results.filter((r) => r.node.id === "s1")).toHaveLength(1);
    });

    it("includes path information", () => {
      const g = buildGraph();
      const results = traverse(g, "c3", { order: "bfs", maxDepth: 2 });
      const deep = results.find((r) => r.depth === 2);
      if (deep) {
        expect(deep.path.length).toBe(3);
        expect(deep.path[0]).toBe("c3");
      }
    });

    it("filters by node type", () => {
      const g = buildGraph();
      const results = traverse(g, "c3", {
        direction: "out",
        nodeFilter: (n) => n.type === "case",
      });
      const types = results.map((r) => r.node.type);
      // Start node is always included
      expect(types.every((t) => t === "case")).toBe(true);
    });
  });

  describe("findPaths", () => {
    it("finds all paths between two nodes", () => {
      const g = buildGraph();
      const paths = findPaths(g, "c3", "s1");
      expect(paths.length).toBeGreaterThan(0);
      for (const path of paths) {
        expect(path[0]).toBe("c3");
        expect(path[path.length - 1]).toBe("s1");
      }
    });

    it("returns empty when no path exists", () => {
      const g = buildGraph();
      const paths = findPaths(g, "s1", "c3");
      expect(paths).toHaveLength(0);
    });

    it("returns empty for missing nodes", () => {
      const g = buildGraph();
      expect(findPaths(g, "missing", "s1")).toHaveLength(0);
    });

    it("finds direct path", () => {
      const g = buildGraph();
      const paths = findPaths(g, "c1", "s1");
      expect(paths).toHaveLength(1);
      expect(paths[0]).toEqual(["c1", "s1"]);
    });

    it("respects maxDepth", () => {
      const g = buildGraph();
      const paths = findPaths(g, "c3", "s1", { maxDepth: 1 });
      // c3 -> s1 requires at least 2 hops, so maxDepth 1 should find nothing
      expect(paths).toHaveLength(0);
    });

    it("filters by edge type", () => {
      const g = buildGraph();
      const paths = findPaths(g, "c3", "s1", {
        edgeFilter: (e) => e.type === "cites",
      });
      // Can only use "cites" edges; c3->c1 (cites), but c1->s1 is "interprets" so no path
      expect(paths).toHaveLength(0);
    });

    it("handles self-loop graph without infinite loop", () => {
      const g = graphWithSelfLoop();
      const paths = findPaths(g, "c1", "s1");
      expect(paths).toHaveLength(1);
    });

    it("handles empty graph", () => {
      expect(findPaths(emptyGraph(), "a", "b")).toHaveLength(0);
    });
  });

  describe("shortestPath", () => {
    it("finds the shortest path", () => {
      const g = buildGraph();
      const path = shortestPath(g, "c3", "s1");
      expect(path).not.toBeNull();
      expect(path![0]).toBe("c3");
      expect(path![path!.length - 1]).toBe("s1");
    });

    it("returns self for same node", () => {
      const g = buildGraph();
      expect(shortestPath(g, "c1", "c1")).toEqual(["c1"]);
    });

    it("returns null for missing node", () => {
      const g = buildGraph();
      expect(shortestPath(g, "c1", "missing")).toBeNull();
      expect(shortestPath(g, "missing", "c1")).toBeNull();
    });

    it("returns null when no path exists", () => {
      const g = buildGraph();
      expect(shortestPath(g, "s1", "c3")).toBeNull();
    });

    it("finds path in both directions", () => {
      const g = buildGraph();
      const path = shortestPath(g, "s1", "c3", { direction: "both" });
      expect(path).not.toBeNull();
    });

    it("handles self-loop without infinite loop", () => {
      const g = graphWithSelfLoop();
      const path = shortestPath(g, "c1", "s1");
      expect(path).toEqual(["c1", "s1"]);
    });

    it("handles empty graph", () => {
      expect(shortestPath(emptyGraph(), "a", "b")).toBeNull();
    });

    it("filters by edge type", () => {
      const g = buildGraph();
      // Only "cites" edges: c3->c1 (cites) exists but c1->s1 is "interprets"
      const path = shortestPath(g, "c3", "s1", {
        edgeFilter: (e) => e.type === "cites",
      });
      expect(path).toBeNull();
    });
  });

  describe("query", () => {
    it("returns all nodes with no filters", () => {
      const g = buildGraph();
      const results = query(g, {});
      expect(results).toHaveLength(6);
    });

    it("filters by node type", () => {
      const g = buildGraph();
      const results = query(g, { nodeTypes: ["case"] });
      expect(results).toHaveLength(3);
      expect(results.every((n) => n.type === "case")).toBe(true);
    });

    it("filters by multiple node types", () => {
      const g = buildGraph();
      const results = query(g, { nodeTypes: ["case", "statute"] });
      expect(results).toHaveLength(4);
    });

    it("filters by jurisdiction", () => {
      const g = buildGraph();
      const results = query(g, { jurisdiction: "US" });
      expect(results).toHaveLength(6);
    });

    it("filters by jurisdiction case-insensitive", () => {
      const g = buildGraph();
      const results = query(g, { jurisdiction: "us" });
      expect(results).toHaveLength(6);
    });

    it("filters by title search", () => {
      const g = buildGraph();
      const results = query(g, { titleContains: "miranda" });
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe("c3");
    });

    it("filters by date range", () => {
      const g = buildGraph();
      const results = query(g, { dateFrom: "1900-01-01", dateTo: "1999-12-31" });
      expect(results).toHaveLength(2); // c2 and c3
    });

    it("filters by dateFrom only", () => {
      const g = buildGraph();
      const results = query(g, { dateFrom: "1950-01-01" });
      expect(results).toHaveLength(2);
    });

    it("filters by dateTo only", () => {
      const g = buildGraph();
      const results = query(g, { dateTo: "1900-01-01" });
      expect(results).toHaveLength(2); // s1 (1871) and c1 (1803)
    });

    it("filters by edge type involvement", () => {
      const g = buildGraph();
      const results = query(g, { edgeTypes: ["implements"] });
      expect(results.map((n) => n.id).sort()).toEqual(["r1", "s1"]);
    });

    it("combines multiple filters", () => {
      const g = buildGraph();
      const results = query(g, { nodeTypes: ["case"], titleContains: "brown" });
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe("c2");
    });

    it("combines node type + jurisdiction + date", () => {
      const g = buildGraph();
      const results = query(g, {
        nodeTypes: ["case"],
        jurisdiction: "US",
        dateFrom: "1950-01-01",
      });
      expect(results).toHaveLength(2); // c2 and c3
    });

    it("returns empty for no matches", () => {
      const g = buildGraph();
      expect(query(g, { titleContains: "nonexistent" })).toHaveLength(0);
    });

    it("handles empty graph", () => {
      expect(query(emptyGraph(), {})).toHaveLength(0);
      expect(query(emptyGraph(), { nodeTypes: ["case"] })).toHaveLength(0);
    });
  });

  describe("citationChain", () => {
    it("follows citation edges", () => {
      const g = buildGraph();
      const chain = citationChain(g, "c3");
      const ids = chain.map((r) => r.node.id);
      expect(ids).toContain("c3");
      expect(ids).toContain("c1");
      expect(ids).toContain("c2");
    });

    it("does not follow non-citation edges", () => {
      const g = buildGraph();
      const chain = citationChain(g, "c3");
      const ids = chain.map((r) => r.node.id);
      // s1 is reachable via "interprets" from c1, but citationChain only follows "cites"
      expect(ids).not.toContain("s1");
    });

    it("respects maxDepth", () => {
      const g = buildGraph();
      const chain = citationChain(g, "c3", { maxDepth: 1 });
      expect(chain.every((r) => r.depth <= 1)).toBe(true);
    });

    it("follows inbound citations", () => {
      const g = buildGraph();
      const chain = citationChain(g, "c1", { direction: "in" });
      const ids = chain.map((r) => r.node.id);
      expect(ids).toContain("c2");
      expect(ids).toContain("c3");
    });

    it("returns just self for node with no citations", () => {
      const g = buildGraph();
      const chain = citationChain(g, "dp");
      expect(chain).toHaveLength(1);
      expect(chain[0].node.id).toBe("dp");
    });

    it("returns empty for missing node", () => {
      const g = buildGraph();
      expect(citationChain(g, "missing")).toEqual([]);
    });

    it("handles empty graph", () => {
      expect(citationChain(emptyGraph(), "any")).toEqual([]);
    });
  });

  describe("authorityAnalysis", () => {
    it("ranks nodes by citation count", () => {
      const g = buildGraph();
      const scores = authorityAnalysis(g);
      expect(scores[0].nodeId).toBe("c1"); // cited by c2 and c3
      expect(scores[0].citedBy).toBe(2);
    });

    it("includes all nodes", () => {
      const g = buildGraph();
      const scores = authorityAnalysis(g);
      expect(scores).toHaveLength(6);
    });

    it("computes in-degree and out-degree correctly", () => {
      const g = buildGraph();
      const scores = authorityAnalysis(g);
      const c3 = scores.find((s) => s.nodeId === "c3")!;
      expect(c3.outDegree).toBe(2); // cites c1 and c2
      expect(c3.inDegree).toBe(0);
    });

    it("handles nodes with zero citations", () => {
      const g = buildGraph();
      const scores = authorityAnalysis(g);
      const c3 = scores.find((s) => s.nodeId === "c3")!;
      expect(c3.citedBy).toBe(0);
    });

    it("handles empty graph", () => {
      expect(authorityAnalysis(emptyGraph())).toEqual([]);
    });
  });
});
