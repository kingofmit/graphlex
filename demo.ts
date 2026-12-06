/**
 * GraphLex Demo — Legal Knowledge Graph
 *
 * Run: npx tsx demo.ts
 */

import {
  LegalGraph,
  createStatute,
  createCase,
  createRegulation,
  createConcept,
} from "@graphlex/core";
import { traverse, shortestPath, query, citationChain, authorityAnalysis } from "@graphlex/query";
import { toJSONString, toMermaid, toDOT } from "@graphlex/export";

// --- Build a legal knowledge graph ---

const graph = new LegalGraph();

// Statutes
graph.addNode(createStatute("usc-42-1983", "42 U.S.C. § 1983 — Civil Rights", {
  jurisdiction: "US",
  date: "1871-04-20",
}));
graph.addNode(createStatute("usc-28-1331", "28 U.S.C. § 1331 — Federal Question Jurisdiction", {
  jurisdiction: "US",
  date: "1875-03-03",
}));

// Cases
graph.addNode(createCase("monroe-v-pape", "Monroe v. Pape (1961)", {
  jurisdiction: "US",
  date: "1961-02-20",
  citation: "365 U.S. 167",
}));
graph.addNode(createCase("monell-v-dept", "Monell v. Dept. of Social Services (1978)", {
  jurisdiction: "US",
  date: "1978-06-06",
  citation: "436 U.S. 658",
}));
graph.addNode(createCase("harlow-v-fitzgerald", "Harlow v. Fitzgerald (1982)", {
  jurisdiction: "US",
  date: "1982-06-24",
  citation: "457 U.S. 800",
}));

// Regulation
graph.addNode(createRegulation("cfr-28-35", "28 CFR Part 35 — ADA Title II", {
  jurisdiction: "US",
}));

// Concept
graph.addNode(createConcept("qualified-immunity", "Qualified Immunity"));

// Edges: who cites/interprets/overrules whom
graph.addEdge("monroe-v-pape", "usc-42-1983", "interprets");
graph.addEdge("monell-v-dept", "usc-42-1983", "interprets");
graph.addEdge("monell-v-dept", "monroe-v-pape", "cites");
graph.addEdge("monell-v-dept", "monroe-v-pape", "overrules", { note: "partially overruled" });
graph.addEdge("harlow-v-fitzgerald", "monell-v-dept", "cites");
graph.addEdge("harlow-v-fitzgerald", "qualified-immunity", "interprets");
graph.addEdge("cfr-28-35", "usc-42-1983", "implements");

console.log("=== GraphLex Demo ===\n");
console.log(`Graph: ${graph.nodeCount} nodes, ${graph.edgeCount} edges\n`);

// --- Query: find all cases ---
console.log("--- All Cases ---");
const cases = query(graph, { nodeTypes: ["case"] });
for (const c of cases) {
  console.log(`  ${c.metadata.title} (${c.metadata.citation ?? "no citation"})`);
}

// --- Citation chain from Harlow ---
console.log("\n--- Citation Chain from Harlow v. Fitzgerald ---");
const chain = citationChain(graph, "harlow-v-fitzgerald");
for (const r of chain) {
  console.log(`  ${"  ".repeat(r.depth)}${r.node.metadata.title} (depth ${r.depth})`);
}

// --- Shortest path ---
console.log("\n--- Shortest Path: Harlow → Section 1983 ---");
const path = shortestPath(graph, "harlow-v-fitzgerald", "usc-42-1983");
if (path) {
  console.log(`  ${path.map((id) => graph.getNode(id)!.metadata.title).join(" → ")}`);
} else {
  console.log("  No path found");
}

// --- Authority analysis ---
console.log("\n--- Authority Rankings (by citations received) ---");
const authorities = authorityAnalysis(graph);
for (const a of authorities.slice(0, 5)) {
  console.log(`  ${a.node.metadata.title}: ${a.citedBy} citations, in-degree ${a.inDegree}`);
}

// --- Export: Mermaid ---
console.log("\n--- Mermaid Diagram ---");
console.log(toMermaid(graph));

console.log("\n--- JSON Export (excerpt) ---");
const json = JSON.parse(toJSONString(graph));
console.log(`  Format: ${json.format}, Nodes: ${json.graph.stats.nodeCount}, Edges: ${json.graph.stats.edgeCount}`);

console.log("\nDone.");
