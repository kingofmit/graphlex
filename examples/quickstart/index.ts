/**
 * GraphLex Quickstart — 30 lines to your first legal knowledge graph
 *
 * Run: npx tsx index.ts
 */

import { LegalGraph, createStatute, createCase, createRegulation } from "@graphlex/core";
import { shortestPath, citationChain, authorityAnalysis } from "@graphlex/query";
import { toMermaid } from "@graphlex/export";

// 1. Build a graph
const graph = new LegalGraph();
graph.addNode(createStatute("4th", "Fourth Amendment", { jurisdiction: "US" }));
graph.addNode(createCase("katz", "Katz v. United States", { citation: "389 U.S. 347" }));
graph.addNode(createCase("carpenter", "Carpenter v. United States", { citation: "585 U.S. 296" }));
graph.addNode(createRegulation("cfr23", "28 CFR Part 23"));

graph.addEdge("katz", "4th", "interprets");
graph.addEdge("carpenter", "katz", "cites");
graph.addEdge("cfr23", "4th", "implements");

// 2. Query it
const path = shortestPath(graph, "carpenter", "4th");
console.log("Shortest path:", path?.map((id) => graph.getNode(id)!.metadata.title).join(" → "));

const chain = citationChain(graph, "carpenter");
console.log("Citation chain:", chain.map((r) => r.node.metadata.title).join(" → "));

const top = authorityAnalysis(graph);
console.log("Most cited:", top[0].node.metadata.title, `(${top[0].citedBy}x)`);

// 3. Export
console.log("\n" + toMermaid(graph));
