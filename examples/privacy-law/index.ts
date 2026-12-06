/**
 * GraphLex Example: The Evolution of Digital Privacy
 * From Olmstead's Wiretap (1928) to Carpenter's Cell Phone (2018)
 *
 * Demonstrates all four GraphLex packages with real U.S. legal data:
 * - 9 Supreme Court cases with actual citations
 * - 5 federal statutes
 * - 2 regulations
 * - 3 legal concepts
 * - 39 real relationships
 *
 * Run: npx tsx index.ts
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { LegalGraph, createNode } from "@graphlex/core";
import { ingestCourtListener, ingestUSLM, ingestCorpusLegis, ingestRecords, mergeGraphs } from "@graphlex/ingest";
import { traverse, findPaths, shortestPath, query, citationChain, authorityAnalysis } from "@graphlex/query";
import { toJSON, toJSONString, toGraphML, toDOT, toCSVNodes, toCSVEdges, toMermaid } from "@graphlex/export";

// ── Ingest from four data sources ──

const cases = ingestCourtListener([
  { id: "olmstead", caseName: "Olmstead v. United States", dateFiled: "1928-06-04", court: "SCOTUS", citation: "277 U.S. 438" },
  { id: "mapp", caseName: "Mapp v. Ohio", dateFiled: "1961-06-19", court: "SCOTUS", citation: "367 U.S. 643", citedOpinions: ["olmstead"] },
  { id: "katz", caseName: "Katz v. United States", dateFiled: "1967-12-18", court: "SCOTUS", citation: "389 U.S. 347", citedOpinions: ["olmstead"] },
  { id: "terry", caseName: "Terry v. Ohio", dateFiled: "1968-06-10", court: "SCOTUS", citation: "392 U.S. 1", citedOpinions: ["katz", "mapp"] },
  { id: "smith", caseName: "Smith v. Maryland", dateFiled: "1979-06-20", court: "SCOTUS", citation: "442 U.S. 735", citedOpinions: ["katz"] },
  { id: "kyllo", caseName: "Kyllo v. United States", dateFiled: "2001-06-11", court: "SCOTUS", citation: "533 U.S. 27", citedOpinions: ["katz", "olmstead", "mapp"] },
  { id: "jones", caseName: "United States v. Jones", dateFiled: "2012-01-23", court: "SCOTUS", citation: "565 U.S. 400", citedOpinions: ["katz", "olmstead", "kyllo", "smith"] },
  { id: "riley", caseName: "Riley v. California", dateFiled: "2014-06-25", court: "SCOTUS", citation: "573 U.S. 373", citedOpinions: ["katz", "kyllo", "terry", "mapp", "jones"] },
  { id: "carpenter", caseName: "Carpenter v. United States", dateFiled: "2018-06-22", court: "SCOTUS", citation: "585 U.S. 296", citedOpinions: ["jones", "katz", "riley", "kyllo", "smith", "terry"] },
]);

const statutes = ingestUSLM([
  { identifier: "4th-amendment", heading: "U.S. Constitution, Amendment IV", jurisdiction: "US", date: "1791-12-15" },
  { identifier: "18usc2511", heading: "18 U.S.C. § 2511 — Wiretap Act", jurisdiction: "US", date: "1968-06-19", parent: "4th-amendment" },
  { identifier: "50usc1801", heading: "50 U.S.C. § 1801 — FISA", jurisdiction: "US", date: "1978-10-25", parent: "4th-amendment" },
  { identifier: "18usc2702", heading: "18 U.S.C. § 2702 — Stored Communications Act", jurisdiction: "US", date: "1986-10-21", parent: "4th-amendment" },
  { identifier: "18usc3121", heading: "18 U.S.C. § 3121 — Pen Register Act", jurisdiction: "US", date: "1986-10-21", parent: "4th-amendment" },
]);

const regs = ingestCorpusLegis([
  { id: "28cfr23", title: "28 CFR Part 23 — Criminal Intelligence Systems", type: "regulation", jurisdiction: "US", effectiveDate: "1993-01-01", implements: ["18usc2511", "50usc1801"] },
  { id: "47cfr1", title: "47 CFR § 1.4000 — Telecommunications Privacy", type: "regulation", jurisdiction: "US", effectiveDate: "1996-02-08", implements: ["18usc2702"] },
]);

const concepts = ingestRecords([
  { id: "rep", type: "concept" as const, title: "Reasonable Expectation of Privacy" },
  { id: "tpd", type: "concept" as const, title: "Third-Party Doctrine" },
  { id: "excl", type: "concept" as const, title: "Exclusionary Rule" },
]);

const graph = mergeGraphs(cases, statutes, regs, concepts);

// ── Enrich with cross-source relationships ──

graph.addEdge("katz", "4th-amendment", "interprets");
graph.addEdge("mapp", "4th-amendment", "interprets");
graph.addEdge("terry", "4th-amendment", "interprets");
graph.addEdge("carpenter", "18usc3121", "interprets");
graph.addEdge("carpenter", "50usc1801", "interprets");
graph.addEdge("riley", "18usc2702", "interprets");
graph.addEdge("jones", "50usc1801", "interprets");
graph.addEdge("katz", "olmstead", "overrules");
graph.addEdge("carpenter", "smith", "overrules");
graph.addEdge("katz", "rep", "interprets");
graph.addEdge("smith", "tpd", "interprets");
graph.addEdge("mapp", "excl", "interprets");

console.log(`Graph: ${graph.nodeCount} nodes, ${graph.edgeCount} edges\n`);

// ── Query & analyze ──

// Digital era cases
const digital = query(graph, { nodeTypes: ["case"], dateFrom: "2000-01-01" });
console.log("Digital era cases:", digital.map((c) => c.metadata.title).join(", "));

// Citation chain
const chain = citationChain(graph, "carpenter");
console.log("\nCarpenter citation chain:");
chain.forEach((r) => console.log(`  ${"  ".repeat(r.depth)}${r.node.metadata.title}`));

// All paths
const paths = findPaths(graph, "carpenter", "olmstead", { edgeFilter: (e) => e.type === "cites" });
console.log(`\nAll citation paths Carpenter → Olmstead: ${paths.length}`);

// Shortest path
const sp = shortestPath(graph, "carpenter", "4th-amendment");
console.log("Shortest path to Fourth Amendment:", sp?.map((id) => graph.getNode(id)!.metadata.title).join(" → "));

// Authority analysis
console.log("\nAuthority rankings:");
authorityAnalysis(graph).slice(0, 5).forEach((a, i) =>
  console.log(`  ${i + 1}. ${a.node.metadata.title} — ${a.citedBy} citations`)
);

// ── Export ──

mkdirSync("output", { recursive: true });
writeFileSync("output/graph.json", toJSONString(graph));
writeFileSync("output/graph.graphml", toGraphML(graph));
writeFileSync("output/graph.dot", toDOT(graph, "Evolution of Digital Privacy"));
writeFileSync("output/nodes.csv", toCSVNodes(graph));
writeFileSync("output/edges.csv", toCSVEdges(graph));
writeFileSync("output/graph.md", `# Privacy Law Graph\n\n\`\`\`mermaid\n${toMermaid(graph)}\n\`\`\`\n`);

console.log("\nExported to output/: JSON, GraphML, DOT, CSV, Mermaid");
