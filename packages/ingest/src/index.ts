/**
 * @module @graphlex/ingest
 * Importers for common legal data formats
 *
 * Part of A Naturalistic Jurisprudence.
 * https://naturalisticjurisprudence.com/projects/graphlex
 */

import {
  LegalGraph,
  LegalNode,
  NodeType,
  EdgeType,
  EdgeMetadata,
  createStatute,
  createCase,
  createRegulation,
} from "@graphlex/core";

export const VERSION = "0.1.0";

// --- Ingest Errors ---

export class IngestError extends Error {
  constructor(message: string, public readonly context?: Record<string, unknown>) {
    super(message);
    this.name = "IngestError";
  }
}

// --- Ingest Result ---

export interface IngestResult {
  graph: LegalGraph;
  skipped: Array<{ id: string; reason: string }>;
}

// --- Generic Record Format ---

export interface IngestRecord {
  id: string;
  type: NodeType;
  title: string;
  jurisdiction?: string;
  date?: string;
  url?: string;
  citation?: string;
  metadata?: Record<string, unknown>;
  edges?: Array<{
    target: string;
    type: EdgeType;
    metadata?: EdgeMetadata;
  }>;
}

export function ingestRecords(records: IngestRecord[]): LegalGraph {
  const graph = new LegalGraph();
  if (records.length === 0) return graph;

  // First pass: add all nodes, skip duplicates
  for (const rec of records) {
    if (!rec.id || !rec.title) continue;
    if (graph.hasNode(rec.id)) continue;

    const { metadata: extra, ...rest } = rec;
    const node: LegalNode = {
      id: rec.id,
      type: rec.type,
      metadata: {
        title: rest.title,
        jurisdiction: rest.jurisdiction,
        date: rest.date,
        url: rest.url,
        citation: rest.citation,
        ...extra,
      },
    };
    graph.addNode(node);
  }

  // Second pass: add edges (only if both endpoints exist)
  for (const rec of records) {
    if (!rec.edges) continue;
    for (const edge of rec.edges) {
      if (graph.hasNode(rec.id) && graph.hasNode(edge.target)) {
        graph.addEdge(rec.id, edge.target, edge.type, edge.metadata ?? {});
      }
    }
  }

  return graph;
}

// --- USLM XML Importer ---

export interface USLMSection {
  identifier: string;
  heading: string;
  jurisdiction?: string;
  date?: string;
  url?: string;
  level?: string;
  parent?: string;
}

export function ingestUSLM(sections: USLMSection[]): LegalGraph {
  const graph = new LegalGraph();
  if (sections.length === 0) return graph;

  for (const sec of sections) {
    if (!sec.identifier || !sec.heading) continue;
    if (graph.hasNode(sec.identifier)) continue;

    graph.addNode(
      createStatute(sec.identifier, sec.heading, {
        jurisdiction: sec.jurisdiction ?? "US",
        date: sec.date,
        url: sec.url,
        level: sec.level,
      })
    );
  }

  // Link children to parents
  for (const sec of sections) {
    if (sec.parent && graph.hasNode(sec.identifier) && graph.hasNode(sec.parent)) {
      graph.addEdge(sec.identifier, sec.parent, "relatedTo", { note: "child-of" });
    }
  }

  return graph;
}

// --- CourtListener Importer ---

export interface CourtListenerOpinion {
  id: string;
  caseName: string;
  dateFiled: string;
  court: string;
  citation?: string;
  url?: string;
  citedOpinions?: string[];
}

export function ingestCourtListener(opinions: CourtListenerOpinion[]): LegalGraph {
  const graph = new LegalGraph();
  if (opinions.length === 0) return graph;

  for (const op of opinions) {
    if (!op.id || !op.caseName) continue;
    if (graph.hasNode(op.id)) continue;

    graph.addNode(
      createCase(op.id, op.caseName, {
        jurisdiction: op.court,
        date: op.dateFiled,
        citation: op.citation,
        url: op.url,
      })
    );
  }

  // Add citation edges
  for (const op of opinions) {
    if (!op.citedOpinions) continue;
    for (const citedId of op.citedOpinions) {
      if (graph.hasNode(op.id) && graph.hasNode(citedId)) {
        graph.addEdge(op.id, citedId, "cites");
      }
    }
  }

  return graph;
}

// --- Corpus Legis Importer ---

export interface CorpusLegisRule {
  id: string;
  title: string;
  type: "statute" | "regulation";
  jurisdiction?: string;
  effectiveDate?: string;
  implements?: string[];
  modifies?: string[];
}

export function ingestCorpusLegis(rules: CorpusLegisRule[]): LegalGraph {
  const graph = new LegalGraph();
  if (rules.length === 0) return graph;

  for (const rule of rules) {
    if (!rule.id || !rule.title) continue;
    if (graph.hasNode(rule.id)) continue;

    const creator = rule.type === "statute" ? createStatute : createRegulation;
    graph.addNode(
      creator(rule.id, rule.title, {
        jurisdiction: rule.jurisdiction,
        date: rule.effectiveDate,
      })
    );
  }

  for (const rule of rules) {
    if (rule.implements) {
      for (const targetId of rule.implements) {
        if (graph.hasNode(rule.id) && graph.hasNode(targetId)) {
          graph.addEdge(rule.id, targetId, "implements");
        }
      }
    }
    if (rule.modifies) {
      for (const targetId of rule.modifies) {
        if (graph.hasNode(rule.id) && graph.hasNode(targetId)) {
          graph.addEdge(rule.id, targetId, "modifies");
        }
      }
    }
  }

  return graph;
}

// --- Merge Utility ---

export function mergeGraphs(...graphs: LegalGraph[]): LegalGraph {
  const merged = new LegalGraph();

  for (const g of graphs) {
    for (const node of g.getNodes()) {
      if (!merged.hasNode(node.id)) {
        merged.addNode({ ...node, metadata: { ...node.metadata } });
      }
    }
    for (const edge of g.getEdges()) {
      if (merged.hasNode(edge.source) && merged.hasNode(edge.target)) {
        merged.addEdge(edge.source, edge.target, edge.type, { ...edge.metadata });
      }
    }
  }

  return merged;
}
