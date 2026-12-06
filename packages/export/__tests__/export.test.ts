import { describe, it, expect } from "vitest";
import {
  LegalGraph,
  createStatute,
  createCase,
} from "@graphlex/core";
import {
  VERSION,
  toJSON,
  toJSONString,
  toGraphML,
  toDOT,
  toCSVNodes,
  toCSVEdges,
  toMermaid,
} from "../src/index";

function buildGraph(): LegalGraph {
  const g = new LegalGraph();
  g.addNode(createStatute("s1", "42 U.S.C. § 1983", { jurisdiction: "US", date: "1871-04-20" }));
  g.addNode(createCase("c1", "Marbury v. Madison", { jurisdiction: "US", citation: "5 U.S. 137" }));
  g.addEdge("c1", "s1", "interprets");
  return g;
}

function emptyGraph(): LegalGraph {
  return new LegalGraph();
}

describe("@graphlex/export", () => {
  it("exports a version", () => {
    expect(VERSION).toBe("0.1.0");
  });

  describe("JSON export", () => {
    it("produces valid JSON export", () => {
      const g = buildGraph();
      const result = toJSON(g);
      expect(result.format).toBe("graphlex-json");
      expect(result.graph.nodes).toHaveLength(2);
      expect(result.graph.edges).toHaveLength(1);
      expect(result.graph.stats.nodeCount).toBe(2);
      expect(result.graph.stats.edgeCount).toBe(1);
    });

    it("produces parseable JSON string", () => {
      const g = buildGraph();
      const str = toJSONString(g);
      const parsed = JSON.parse(str);
      expect(parsed.format).toBe("graphlex-json");
    });

    it("supports compact JSON", () => {
      const g = buildGraph();
      const pretty = toJSONString(g, true);
      const compact = toJSONString(g, false);
      expect(compact.length).toBeLessThan(pretty.length);
    });

    it("handles empty graph", () => {
      const result = toJSON(emptyGraph());
      expect(result.graph.nodes).toHaveLength(0);
      expect(result.graph.edges).toHaveLength(0);
      expect(result.graph.stats.nodeCount).toBe(0);
      expect(result.graph.stats.edgeCount).toBe(0);
    });
  });

  describe("GraphML export", () => {
    it("produces valid GraphML", () => {
      const g = buildGraph();
      const xml = toGraphML(g);
      expect(xml).toContain('<?xml version="1.0"');
      expect(xml).toContain("<graphml");
      expect(xml).toContain('<node id="s1">');
      expect(xml).toContain('<node id="c1">');
      expect(xml).toContain('<edge id="e1"');
      expect(xml).toContain("interprets");
    });

    it("escapes special XML characters", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", 'Title with "quotes" & <brackets>'));
      const xml = toGraphML(g);
      expect(xml).toContain("&amp;");
      expect(xml).toContain("&lt;");
      expect(xml).toContain("&quot;");
    });

    it("handles empty graph", () => {
      const xml = toGraphML(emptyGraph());
      expect(xml).toContain("<graphml");
      expect(xml).toContain("</graphml>");
      expect(xml).not.toContain("<node");
      expect(xml).not.toContain("<edge");
    });

    it("omits optional data elements when metadata absent", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Test")); // no jurisdiction, date, citation
      const xml = toGraphML(g);
      // Key definitions are always present (schema-level), but data elements should be absent
      expect(xml).toContain('<key id="nodeJurisdiction"'); // key def always there
      expect(xml).not.toContain('<data key="nodeJurisdiction">'); // no data element
      expect(xml).not.toContain('<data key="nodeDate">');
      expect(xml).not.toContain('<data key="nodeCitation">');
    });
  });

  describe("DOT export", () => {
    it("produces valid DOT", () => {
      const g = buildGraph();
      const dot = toDOT(g);
      expect(dot).toContain("digraph");
      expect(dot).toContain('"s1"');
      expect(dot).toContain('"c1"');
      expect(dot).toContain("->");
      expect(dot).toContain("interprets");
    });

    it("uses custom title", () => {
      const g = buildGraph();
      const dot = toDOT(g, "My Graph");
      expect(dot).toContain("My Graph");
    });

    it("escapes quotes in DOT labels", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", 'Title with "quotes"'));
      const dot = toDOT(g);
      expect(dot).toContain('\\"quotes\\"');
      expect(dot).not.toContain("&quot;"); // should NOT use XML escaping
    });

    it("escapes backslashes in DOT labels", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Path\\to\\thing"));
      const dot = toDOT(g);
      expect(dot).toContain("Path\\\\to\\\\thing");
    });

    it("escapes quotes in DOT title", () => {
      const g = emptyGraph();
      const dot = toDOT(g, 'Graph "with" quotes');
      expect(dot).toContain('digraph "Graph \\"with\\" quotes"');
    });

    it("handles empty graph", () => {
      const dot = toDOT(emptyGraph());
      expect(dot).toContain("digraph");
      expect(dot).toContain("}");
      expect(dot).not.toContain("->");
    });

    it("truncates long titles", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "A".repeat(50)));
      const dot = toDOT(g);
      expect(dot).toContain("...");
    });
  });

  describe("CSV export", () => {
    it("exports nodes as CSV", () => {
      const g = buildGraph();
      const csv = toCSVNodes(g);
      const lines = csv.split("\n");
      expect(lines[0]).toBe("id,type,title,jurisdiction,date,citation");
      expect(lines).toHaveLength(3); // header + 2 nodes
    });

    it("exports edges as CSV", () => {
      const g = buildGraph();
      const csv = toCSVEdges(g);
      const lines = csv.split("\n");
      expect(lines[0]).toBe("id,source,target,type");
      expect(lines).toHaveLength(2); // header + 1 edge
    });

    it("escapes commas in values", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Title, with comma"));
      const csv = toCSVNodes(g);
      expect(csv).toContain('"Title, with comma"');
    });

    it("escapes newlines in values", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "Line1\nLine2"));
      const csv = toCSVNodes(g);
      expect(csv).toContain('"Line1\nLine2"');
    });

    it("escapes double quotes in values", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", 'Has "quotes" inside'));
      const csv = toCSVNodes(g);
      expect(csv).toContain('""quotes""');
    });

    it("guards against formula injection with = prefix", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "=SUM(1+1)"));
      const csv = toCSVNodes(g);
      expect(csv).toContain("\"'=SUM(1+1)\"");
    });

    it("guards against formula injection with + prefix", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "+cmd|'/C calc'!A0"));
      const csv = toCSVNodes(g);
      expect(csv).toContain("\"'+cmd");
    });

    it("guards against formula injection with - prefix", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "-1+1"));
      const csv = toCSVNodes(g);
      expect(csv).toContain("\"'-1+1\"");
    });

    it("guards against formula injection with @ prefix", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "@SUM(A1)"));
      const csv = toCSVNodes(g);
      expect(csv).toContain("\"'@SUM(A1)\"");
    });

    it("handles empty graph", () => {
      const nodes = toCSVNodes(emptyGraph());
      const edges = toCSVEdges(emptyGraph());
      expect(nodes).toBe("id,type,title,jurisdiction,date,citation");
      expect(edges).toBe("id,source,target,type");
    });
  });

  describe("Mermaid export", () => {
    it("produces valid Mermaid diagram", () => {
      const g = buildGraph();
      const md = toMermaid(g);
      expect(md).toContain("graph LR");
      expect(md).toContain("-->|interprets|");
    });

    it("sanitizes node IDs", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("usc-42-1983", "Test"));
      const md = toMermaid(g);
      expect(md).toContain("usc_42_1983");
    });

    it("escapes quotes in Mermaid labels", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", 'Title "quoted"'));
      const md = toMermaid(g);
      expect(md).not.toContain('"quoted"'); // should be escaped
      expect(md).toContain("#quot;");
    });

    it("truncates long Mermaid labels", () => {
      const g = new LegalGraph();
      g.addNode(createStatute("s1", "A".repeat(40)));
      const md = toMermaid(g);
      expect(md).toContain("...");
    });

    it("handles empty graph", () => {
      const md = toMermaid(emptyGraph());
      expect(md).toBe("graph LR");
    });
  });
});
