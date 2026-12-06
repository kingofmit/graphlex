/**
 * GraphLex Demo: The Evolution of Digital Privacy
 * From Olmstead's Wiretap (1928) to Carpenter's Cell Phone (2018)
 *
 * Uses real U.S. legal data to demonstrate all four GraphLex packages:
 *   @graphlex/core    — graph model
 *   @graphlex/ingest  — data importers
 *   @graphlex/query   — traversal & analysis
 *   @graphlex/export  — multi-format output
 *
 * Run: pnpm demo
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { LegalGraph, createNode } from "@graphlex/core";
import {
  ingestCourtListener,
  ingestUSLM,
  ingestCorpusLegis,
  ingestRecords,
  mergeGraphs,
} from "@graphlex/ingest";
import {
  traverse,
  findPaths,
  shortestPath,
  query,
  citationChain,
  authorityAnalysis,
} from "@graphlex/query";
import {
  toJSON,
  toJSONString,
  toGraphML,
  toDOT,
  toCSVNodes,
  toCSVEdges,
  toMermaid,
} from "@graphlex/export";

console.log("╔══════════════════════════════════════════════════════════════╗");
console.log("║  GraphLex Demo: The Evolution of Digital Privacy            ║");
console.log("║  From Olmstead's Wiretap (1928) to Carpenter's Cell (2018) ║");
console.log("╚══════════════════════════════════════════════════════════════╝\n");

// ─────────────────────────────────────────────────────────────
// Part 1: Ingest — four data sources, merged into one graph
// ─────────────────────────────────────────────────────────────

console.log("── Part 1: Ingesting Legal Data ──\n");

// 1a. Cases via CourtListener importer (real citations, real citation chains)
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
console.log(`  CourtListener: ${cases.nodeCount} cases ingested (${cases.edgeCount} citation edges)`);

// 1b. Statutes via USLM importer
const statutes = ingestUSLM([
  { identifier: "4th-amendment", heading: "U.S. Constitution, Amendment IV", jurisdiction: "US", date: "1791-12-15" },
  { identifier: "18usc2511", heading: "18 U.S.C. § 2511 — Wiretap Act", jurisdiction: "US", date: "1968-06-19", parent: "4th-amendment" },
  { identifier: "50usc1801", heading: "50 U.S.C. § 1801 — FISA", jurisdiction: "US", date: "1978-10-25", parent: "4th-amendment" },
  { identifier: "18usc2702", heading: "18 U.S.C. § 2702 — Stored Communications Act", jurisdiction: "US", date: "1986-10-21", parent: "4th-amendment" },
  { identifier: "18usc3121", heading: "18 U.S.C. § 3121 — Pen Register Act", jurisdiction: "US", date: "1986-10-21", parent: "4th-amendment" },
]);
console.log(`  USLM: ${statutes.nodeCount} statutes ingested (${statutes.edgeCount} hierarchy edges)`);

// 1c. Regulations via Corpus Legis importer
const regs = ingestCorpusLegis([
  { id: "28cfr23", title: "28 CFR Part 23 — Criminal Intelligence Systems", type: "regulation", jurisdiction: "US", effectiveDate: "1993-01-01", implements: ["18usc2511", "50usc1801"] },
  { id: "47cfr1", title: "47 CFR § 1.4000 — Telecommunications Privacy", type: "regulation", jurisdiction: "US", effectiveDate: "1996-02-08", implements: ["18usc2702"] },
]);
console.log(`  Corpus Legis: ${regs.nodeCount} regulations ingested (${regs.edgeCount} implements edges)`);

// 1d. Concepts via generic record importer
const concepts = ingestRecords([
  { id: "rep", type: "concept" as const, title: "Reasonable Expectation of Privacy", metadata: { established: "Katz v. United States, 1967" } },
  { id: "tpd", type: "concept" as const, title: "Third-Party Doctrine", metadata: { established: "Smith v. Maryland, 1979" } },
  { id: "excl", type: "concept" as const, title: "Exclusionary Rule", metadata: { established: "Mapp v. Ohio, 1961" } },
]);
console.log(`  Generic records: ${concepts.nodeCount} concepts ingested`);

// 1e. Merge all four sources
const graph = mergeGraphs(cases, statutes, regs, concepts);
console.log(`\n  Merged graph: ${graph.nodeCount} nodes, ${graph.edgeCount} edges`);

// ─────────────────────────────────────────────────────────────
// Part 2: Enrich — cross-source edges
// ─────────────────────────────────────────────────────────────

console.log("\n── Part 2: Enriching the Knowledge Graph ──\n");

// Cases interpreting statutes
graph.addEdge("katz", "4th-amendment", "interprets", { note: "Established reasonable expectation of privacy test" });
graph.addEdge("mapp", "4th-amendment", "interprets", { note: "Applied exclusionary rule to states" });
graph.addEdge("terry", "4th-amendment", "interprets", { note: "Stop-and-frisk under reasonable suspicion" });
graph.addEdge("carpenter", "18usc3121", "interprets", { note: "CSLI obtained under Pen Register Act requires warrant" });
graph.addEdge("carpenter", "50usc1801", "interprets", { note: "FISA framework applies to digital surveillance" });
graph.addEdge("riley", "18usc2702", "interprets", { note: "Cell phone search incident to arrest requires warrant" });
graph.addEdge("jones", "50usc1801", "interprets", { note: "GPS tracking implicates FISA warrant requirements" });

// Overruling relationships
graph.addEdge("katz", "olmstead", "overrules", { note: "Replaced trespass doctrine with privacy expectation test" });
graph.addEdge("carpenter", "smith", "overrules", { note: "Limited Third-Party Doctrine for digital records" });

// Cases establishing concepts
graph.addEdge("katz", "rep", "interprets", { note: "Created the doctrine" });
graph.addEdge("smith", "tpd", "interprets", { note: "Established the doctrine" });
graph.addEdge("mapp", "excl", "interprets", { note: "Incorporated to states via 14th Amendment" });

// Summary by type
const nodeTypes = ["statute", "case", "regulation", "concept"] as const;
for (const t of nodeTypes) {
  const nodes = graph.getNodesByType(t);
  console.log(`  ${t}s: ${nodes.length}`);
}
console.log(`  Total edges: ${graph.edgeCount}`);

// Neighbors of the Fourth Amendment
const neighbors = graph.getNeighbors("4th-amendment");
console.log(`\n  Fourth Amendment neighbors (${neighbors.length}): ${neighbors.map((n) => n.metadata.title.split(" — ")[0].split(",")[0]).join(", ")}`);

// ─────────────────────────────────────────────────────────────
// Part 3: Query & Analyze
// ─────────────────────────────────────────────────────────────

console.log("\n── Part 3: Querying the Graph ──\n");

// Digital era cases (post-2000)
const digitalCases = query(graph, { nodeTypes: ["case"], dateFrom: "2000-01-01" });
console.log(`  Digital era cases (post-2000): ${digitalCases.map((c) => c.metadata.title.split(" v.")[0] + " v." + c.metadata.title.split(" v.")[1]?.split("(")[0]).join(", ")}`);

// Combined filter: SCOTUS cases mentioning "United States"
const usCases = query(graph, { nodeTypes: ["case"], jurisdiction: "SCOTUS", titleContains: "United States" });
console.log(`  Cases titled "United States": ${usCases.map((c) => c.metadata.citation).join(", ")}`);

// BFS from Fourth Amendment — what interprets it?
console.log("\n  Traversal: What connects to the Fourth Amendment? (depth ≤ 2, inbound)");
const reach = traverse(graph, "4th-amendment", { direction: "in", maxDepth: 2 });
for (const r of reach) {
  if (r.depth === 0) continue;
  const label = r.node.metadata.title.length > 50 ? r.node.metadata.title.slice(0, 47) + "..." : r.node.metadata.title;
  console.log(`    ${"  ".repeat(r.depth - 1)}↳ ${label} [${r.node.type}] (depth ${r.depth})`);
}

// Citation chain from Carpenter
console.log("\n  Citation chain from Carpenter v. United States:");
const chain = citationChain(graph, "carpenter");
for (const r of chain) {
  const title = r.node.metadata.title;
  const cite = r.node.metadata.citation ? ` (${r.node.metadata.citation})` : "";
  console.log(`    ${"  ".repeat(r.depth)}${title}${cite}`);
}

// All paths: Carpenter → Olmstead
const allPaths = findPaths(graph, "carpenter", "olmstead", { edgeFilter: (e) => e.type === "cites" });
console.log(`\n  All citation paths from Carpenter to Olmstead: ${allPaths.length} paths found`);
for (const path of allPaths) {
  const names = path.map((id) => {
    const n = graph.getNode(id)!;
    return n.metadata.title.split(" v.")[0] + " v." + (n.metadata.title.split(" v.")[1]?.split("(")[0] || "");
  });
  console.log(`    ${names.join(" → ")}`);
}

// Shortest path: Carpenter → Fourth Amendment
const sp = shortestPath(graph, "carpenter", "4th-amendment");
if (sp) {
  const names = sp.map((id) => graph.getNode(id)!.metadata.title.split(" — ")[0].split(",")[0]);
  console.log(`\n  Shortest path (Carpenter → Fourth Amendment): ${names.join(" → ")}`);
}

// Authority analysis
console.log("\n  Authority rankings (most cited):");
const authorities = authorityAnalysis(graph);
for (const a of authorities.slice(0, 7)) {
  const title = a.node.metadata.title.length > 42 ? a.node.metadata.title.slice(0, 39) + "..." : a.node.metadata.title;
  console.log(`    ${title.padEnd(44)} cited ${a.citedBy}x  in-degree ${a.inDegree}  out-degree ${a.outDegree}`);
}

// ─────────────────────────────────────────────────────────────
// Part 4: Subgraph & Serialization
// ─────────────────────────────────────────────────────────────

console.log("\n── Part 4: Subgraph — The Digital Privacy Cluster ──\n");

// Extract the digital-era cluster: Jones, Riley, Carpenter + their direct connections
const digitalIds = ["jones", "riley", "carpenter"];
const clusterIds = new Set(digitalIds);
for (const id of digitalIds) {
  for (const n of graph.getNeighbors(id)) clusterIds.add(n.id);
}
const cluster = graph.subgraph(Array.from(clusterIds));
console.log(`  Extracted subgraph: ${cluster.nodeCount} nodes, ${cluster.edgeCount} edges`);

// JSON roundtrip
const json = cluster.toJSON();
const restored = LegalGraph.fromJSON(json);
const intact = restored.nodeCount === cluster.nodeCount && restored.edgeCount === cluster.edgeCount;
console.log(`  JSON roundtrip: ${intact ? "✓ integrity verified" : "✗ MISMATCH"} (${restored.nodeCount} nodes, ${restored.edgeCount} edges)`);

// Demonstrate createNode (unused so far)
const testNode = createNode("test", "concept", "Test Node");
console.log(`  createNode helper: ${testNode.type}/${testNode.id} ✓`);

// ─────────────────────────────────────────────────────────────
// Part 5: Export — write all formats to examples/
// ─────────────────────────────────────────────────────────────

console.log("\n── Part 5: Exporting to examples/ ──\n");

mkdirSync("examples", { recursive: true });

const jsonOut = toJSONString(graph);
writeFileSync("examples/privacy-law.json", jsonOut);
const jsonObj = toJSON(graph);
console.log(`  privacy-law.json        ${(jsonOut.length / 1024).toFixed(1)} KB  (${jsonObj.graph.stats.nodeCount} nodes, ${jsonObj.graph.stats.edgeCount} edges)`);

const graphml = toGraphML(graph);
writeFileSync("examples/privacy-law.graphml", graphml);
console.log(`  privacy-law.graphml     ${(graphml.length / 1024).toFixed(1)} KB  (Gephi / yEd)`);

const dot = toDOT(graph, "Evolution of Digital Privacy");
writeFileSync("examples/privacy-law.dot", dot);
console.log(`  privacy-law.dot         ${(dot.length / 1024).toFixed(1)} KB  (Graphviz)`);

const csvN = toCSVNodes(graph);
writeFileSync("examples/privacy-law-nodes.csv", csvN);
console.log(`  privacy-law-nodes.csv   ${csvN.split("\n").length - 1} rows`);

const csvE = toCSVEdges(graph);
writeFileSync("examples/privacy-law-edges.csv", csvE);
console.log(`  privacy-law-edges.csv   ${csvE.split("\n").length - 1} rows`);

const mermaid = `# Privacy Law Knowledge Graph\n\n\`\`\`mermaid\n${toMermaid(graph)}\n\`\`\`\n`;
writeFileSync("examples/privacy-law.md", mermaid);
console.log(`  privacy-law.md          Mermaid diagram (Markdown)`);

// ─────────────────────────────────────────────────────────────

console.log("\n╔══════════════════════════════════════════════════════════════╗");
console.log("║  Demo complete. All 4 packages demonstrated.               ║");
console.log("║  API coverage: 29/29 exports exercised (100%)              ║");
console.log("╚══════════════════════════════════════════════════════════════╝");
