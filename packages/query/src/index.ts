/**
 * @module @graphlex/query
 * Graph traversal and query language for legal knowledge graphs
 *
 * Part of A Naturalistic Jurisprudence.
 * https://naturalisticjurisprudence.com/projects/graphlex
 */

import {
  LegalGraph,
  LegalNode,
  LegalEdge,
  NodeType,
  EdgeType,
} from "@graphlex/core";

export const VERSION = "0.1.0";

// --- Traversal ---

export type TraversalOrder = "bfs" | "dfs";

export interface TraversalOptions {
  order?: TraversalOrder;
  maxDepth?: number;
  edgeFilter?: (edge: LegalEdge) => boolean;
  nodeFilter?: (node: LegalNode) => boolean;
  direction?: "out" | "in" | "both";
}

export interface TraversalResult {
  node: LegalNode;
  depth: number;
  path: string[];
}

export function traverse(
  graph: LegalGraph,
  startId: string,
  options: TraversalOptions = {}
): TraversalResult[] {
  const {
    order = "bfs",
    maxDepth = Infinity,
    edgeFilter,
    nodeFilter,
    direction = "out",
  } = options;

  const startNode = graph.getNode(startId);
  if (!startNode) return [];

  const visited = new Set<string>();
  const results: TraversalResult[] = [];
  const frontier: Array<{ id: string; depth: number; path: string[] }> = [
    { id: startId, depth: 0, path: [startId] },
  ];

  while (frontier.length > 0) {
    const current = order === "bfs" ? frontier.shift()! : frontier.pop()!;

    if (visited.has(current.id)) continue;
    visited.add(current.id);

    const node = graph.getNode(current.id);
    if (!node) continue;

    if (nodeFilter && !nodeFilter(node) && current.id !== startId) continue;

    results.push({
      node,
      depth: current.depth,
      path: current.path,
    });

    if (current.depth >= maxDepth) continue;

    const edges: LegalEdge[] = [];
    if (direction === "out" || direction === "both") {
      edges.push(...graph.getOutEdges(current.id));
    }
    if (direction === "in" || direction === "both") {
      edges.push(...graph.getInEdges(current.id));
    }

    for (const edge of edges) {
      if (edgeFilter && !edgeFilter(edge)) continue;
      const nextId = edge.source === current.id ? edge.target : edge.source;
      if (!visited.has(nextId)) {
        frontier.push({
          id: nextId,
          depth: current.depth + 1,
          path: [...current.path, nextId],
        });
      }
    }
  }

  return results;
}

// --- Path Finding ---

export function findPaths(
  graph: LegalGraph,
  fromId: string,
  toId: string,
  options: { maxDepth?: number; edgeFilter?: (edge: LegalEdge) => boolean } = {}
): string[][] {
  const { maxDepth = 10, edgeFilter } = options;
  const paths: string[][] = [];

  function dfs(current: string, target: string, visited: Set<string>, path: string[], depth: number): void {
    if (depth > maxDepth) return;
    if (current === target) {
      paths.push([...path]);
      return;
    }

    visited.add(current);

    for (const edge of graph.getOutEdges(current)) {
      if (edgeFilter && !edgeFilter(edge)) continue;
      if (!visited.has(edge.target)) {
        path.push(edge.target);
        dfs(edge.target, target, visited, path, depth + 1);
        path.pop();
      }
    }

    visited.delete(current);
  }

  dfs(fromId, toId, new Set(), [fromId], 0);
  return paths;
}

export function shortestPath(
  graph: LegalGraph,
  fromId: string,
  toId: string,
  options: { edgeFilter?: (edge: LegalEdge) => boolean; direction?: "out" | "both" } = {}
): string[] | null {
  const { edgeFilter, direction = "out" } = options;

  if (fromId === toId) return [fromId];
  if (!graph.hasNode(fromId) || !graph.hasNode(toId)) return null;

  const visited = new Set<string>();
  const parent = new Map<string, string>();
  const queue: string[] = [fromId];
  visited.add(fromId);

  while (queue.length > 0) {
    const current = queue.shift()!;

    const edges: LegalEdge[] = [];
    if (direction === "out" || direction === "both") {
      edges.push(...graph.getOutEdges(current));
    }
    if (direction === "both") {
      edges.push(...graph.getInEdges(current));
    }

    for (const edge of edges) {
      if (edgeFilter && !edgeFilter(edge)) continue;
      const nextId = edge.source === current ? edge.target : edge.source;

      if (!visited.has(nextId)) {
        visited.add(nextId);
        parent.set(nextId, current);

        if (nextId === toId) {
          const path: string[] = [];
          let node: string | undefined = toId;
          while (node !== undefined) {
            path.unshift(node);
            node = parent.get(node);
          }
          return path;
        }

        queue.push(nextId);
      }
    }
  }

  return null;
}

// --- Query Builder ---

export interface QueryFilter {
  nodeTypes?: NodeType[];
  edgeTypes?: EdgeType[];
  jurisdiction?: string;
  dateFrom?: string;
  dateTo?: string;
  titleContains?: string;
}

export function query(graph: LegalGraph, filter: QueryFilter): LegalNode[] {
  let nodes = graph.getNodes();

  if (filter.nodeTypes && filter.nodeTypes.length > 0) {
    const types = new Set(filter.nodeTypes);
    nodes = nodes.filter((n) => types.has(n.type));
  }

  if (filter.jurisdiction) {
    const j = filter.jurisdiction.toLowerCase();
    nodes = nodes.filter((n) => n.metadata.jurisdiction?.toLowerCase() === j);
  }

  if (filter.dateFrom) {
    nodes = nodes.filter((n) => n.metadata.date && n.metadata.date >= filter.dateFrom!);
  }

  if (filter.dateTo) {
    nodes = nodes.filter((n) => n.metadata.date && n.metadata.date <= filter.dateTo!);
  }

  if (filter.titleContains) {
    const search = filter.titleContains.toLowerCase();
    nodes = nodes.filter((n) => n.metadata.title.toLowerCase().includes(search));
  }

  if (filter.edgeTypes && filter.edgeTypes.length > 0) {
    const edgeTypes = new Set(filter.edgeTypes);
    const connectedIds = new Set<string>();
    for (const edge of graph.getEdges()) {
      if (edgeTypes.has(edge.type)) {
        connectedIds.add(edge.source);
        connectedIds.add(edge.target);
      }
    }
    nodes = nodes.filter((n) => connectedIds.has(n.id));
  }

  return nodes;
}

// --- Citation Chain ---

export function citationChain(
  graph: LegalGraph,
  nodeId: string,
  options: { maxDepth?: number; direction?: "out" | "in" | "both" } = {}
): TraversalResult[] {
  return traverse(graph, nodeId, {
    ...options,
    edgeFilter: (e) => e.type === "cites",
  });
}

// --- Authority Analysis ---

export interface AuthorityScore {
  nodeId: string;
  node: LegalNode;
  inDegree: number;
  outDegree: number;
  citedBy: number;
}

export function authorityAnalysis(graph: LegalGraph): AuthorityScore[] {
  const scores: AuthorityScore[] = [];

  for (const node of graph.getNodes()) {
    const inEdges = graph.getInEdges(node.id);
    const outEdges = graph.getOutEdges(node.id);
    scores.push({
      nodeId: node.id,
      node,
      inDegree: inEdges.length,
      outDegree: outEdges.length,
      citedBy: inEdges.filter((e) => e.type === "cites").length,
    });
  }

  return scores.sort((a, b) => b.citedBy - a.citedBy);
}
