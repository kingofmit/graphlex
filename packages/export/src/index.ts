/**
 * @module @graphlex/export
 * Export legal knowledge subgraphs to JSON, GraphML, and visualization formats
 *
 * Part of A Naturalistic Jurisprudence.
 * https://naturalisticjurisprudence.com/projects/graphlex
 */

import {
  LegalGraph,
  LegalNode,
  LegalEdge,
} from "@graphlex/core";

export const VERSION = "0.1.0";

// --- JSON Export ---

export interface JSONExport {
  format: "graphlex-json";
  version: string;
  generated: string;
  graph: {
    nodes: LegalNode[];
    edges: LegalEdge[];
    stats: {
      nodeCount: number;
      edgeCount: number;
    };
  };
}

export function toJSON(graph: LegalGraph): JSONExport {
  const nodes = graph.getNodes();
  const edges = graph.getEdges();
  return {
    format: "graphlex-json",
    version: VERSION,
    generated: new Date().toISOString(),
    graph: {
      nodes,
      edges,
      stats: {
        nodeCount: nodes.length,
        edgeCount: edges.length,
      },
    },
  };
}

export function toJSONString(graph: LegalGraph, pretty = true): string {
  return JSON.stringify(toJSON(graph), null, pretty ? 2 : undefined);
}

// --- GraphML Export ---

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function toGraphML(graph: LegalGraph): string {
  const lines: string[] = [];

  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<graphml xmlns="http://graphml.graphdrawing.org/graphml">');

  // Key definitions
  lines.push('  <key id="nodeType" for="node" attr.name="type" attr.type="string"/>');
  lines.push('  <key id="nodeTitle" for="node" attr.name="title" attr.type="string"/>');
  lines.push('  <key id="nodeJurisdiction" for="node" attr.name="jurisdiction" attr.type="string"/>');
  lines.push('  <key id="nodeDate" for="node" attr.name="date" attr.type="string"/>');
  lines.push('  <key id="nodeCitation" for="node" attr.name="citation" attr.type="string"/>');
  lines.push('  <key id="edgeType" for="edge" attr.name="type" attr.type="string"/>');
  lines.push('  <key id="edgeWeight" for="edge" attr.name="weight" attr.type="double"/>');

  lines.push('  <graph id="G" edgedefault="directed">');

  for (const node of graph.getNodes()) {
    lines.push(`    <node id="${escapeXml(node.id)}">`);
    lines.push(`      <data key="nodeType">${escapeXml(node.type)}</data>`);
    lines.push(`      <data key="nodeTitle">${escapeXml(node.metadata.title)}</data>`);
    if (node.metadata.jurisdiction) {
      lines.push(`      <data key="nodeJurisdiction">${escapeXml(node.metadata.jurisdiction)}</data>`);
    }
    if (node.metadata.date) {
      lines.push(`      <data key="nodeDate">${escapeXml(node.metadata.date)}</data>`);
    }
    if (node.metadata.citation) {
      lines.push(`      <data key="nodeCitation">${escapeXml(node.metadata.citation)}</data>`);
    }
    lines.push("    </node>");
  }

  for (const edge of graph.getEdges()) {
    lines.push(`    <edge id="${escapeXml(edge.id)}" source="${escapeXml(edge.source)}" target="${escapeXml(edge.target)}">`);
    lines.push(`      <data key="edgeType">${escapeXml(edge.type)}</data>`);
    if (edge.metadata.weight !== undefined) {
      lines.push(`      <data key="edgeWeight">${edge.metadata.weight}</data>`);
    }
    lines.push("    </edge>");
  }

  lines.push("  </graph>");
  lines.push("</graphml>");

  return lines.join("\n");
}

// --- DOT (Graphviz) Export ---

function escapeDot(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n");
}

const NODE_COLORS: Record<string, string> = {
  statute: "#4A90D9",
  case: "#E67E22",
  regulation: "#27AE60",
  concept: "#9B59B6",
};

const EDGE_STYLES: Record<string, string> = {
  cites: "solid",
  modifies: "dashed",
  implements: "dotted",
  overrules: "bold",
  interprets: "solid",
  relatedTo: "dotted",
};

export function toDOT(graph: LegalGraph, title = "GraphLex"): string {
  const lines: string[] = [];

  lines.push(`digraph "${escapeDot(title)}" {`);
  lines.push("  rankdir=LR;");
  lines.push('  node [shape=box, style=filled, fontname="Helvetica"];');
  lines.push("");

  for (const node of graph.getNodes()) {
    const color = NODE_COLORS[node.type] ?? "#CCCCCC";
    const label = node.metadata.title.length > 40
      ? node.metadata.title.slice(0, 37) + "..."
      : node.metadata.title;
    lines.push(`  "${escapeDot(node.id)}" [label="${escapeDot(label)}", fillcolor="${color}", fontcolor="white"];`);
  }

  lines.push("");

  for (const edge of graph.getEdges()) {
    const style = EDGE_STYLES[edge.type] ?? "solid";
    lines.push(`  "${escapeDot(edge.source)}" -> "${escapeDot(edge.target)}" [label="${escapeDot(edge.type)}", style=${style}];`);
  }

  lines.push("}");

  return lines.join("\n");
}

// --- CSV Export ---

function csvEscape(value: string): string {
  // Guard against formula injection: prefix with single quote if starts with formula char
  if (/^[=+\-@\t\r]/.test(value)) {
    return `"'${value.replace(/"/g, '""')}"`;
  }
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCSVNodes(graph: LegalGraph): string {
  const rows: string[] = ["id,type,title,jurisdiction,date,citation"];
  for (const node of graph.getNodes()) {
    const m = node.metadata;
    rows.push(
      [
        csvEscape(node.id),
        csvEscape(node.type),
        csvEscape(m.title),
        csvEscape(m.jurisdiction ?? ""),
        csvEscape(m.date ?? ""),
        csvEscape(m.citation ?? ""),
      ].join(",")
    );
  }
  return rows.join("\n");
}

export function toCSVEdges(graph: LegalGraph): string {
  const rows: string[] = ["id,source,target,type"];
  for (const edge of graph.getEdges()) {
    rows.push(
      [
        csvEscape(edge.id),
        csvEscape(edge.source),
        csvEscape(edge.target),
        csvEscape(edge.type),
      ].join(",")
    );
  }
  return rows.join("\n");
}

// --- Mermaid Export ---

export function toMermaid(graph: LegalGraph): string {
  const lines: string[] = ["graph LR"];

  for (const node of graph.getNodes()) {
    const label = node.metadata.title.length > 30
      ? node.metadata.title.slice(0, 27) + "..."
      : node.metadata.title;
    const safeId = node.id.replace(/[^a-zA-Z0-9_]/g, "_");
    const safeLabel = label.replace(/"/g, "#quot;");
    lines.push(`  ${safeId}["${safeLabel}"]`);
  }

  for (const edge of graph.getEdges()) {
    const srcId = edge.source.replace(/[^a-zA-Z0-9_]/g, "_");
    const tgtId = edge.target.replace(/[^a-zA-Z0-9_]/g, "_");
    const safeType = edge.type.replace(/"/g, "");
    lines.push(`  ${srcId} -->|${safeType}| ${tgtId}`);
  }

  return lines.join("\n");
}
