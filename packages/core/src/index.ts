/**
 * @module @graphlex/core
 * Legal knowledge graph with statute-case-regulation relationships
 *
 * Part of A Naturalistic Jurisprudence.
 * https://naturalisticjurisprudence.com/projects/graphlex
 */

export const VERSION = "0.1.0";

// --- Node Types ---

export type NodeType = "statute" | "case" | "regulation" | "concept";

export interface NodeMetadata {
  title: string;
  jurisdiction?: string;
  date?: string;
  url?: string;
  citation?: string;
  [key: string]: unknown;
}

export interface LegalNode {
  id: string;
  type: NodeType;
  metadata: NodeMetadata;
}

// --- Edge Types ---

export type EdgeType = "cites" | "modifies" | "implements" | "overrules" | "interprets" | "relatedTo";

export interface EdgeMetadata {
  weight?: number;
  date?: string;
  note?: string;
  [key: string]: unknown;
}

export interface LegalEdge {
  id: string;
  source: string;
  target: string;
  type: EdgeType;
  metadata: EdgeMetadata;
}

// --- Graph ---

export class LegalGraph {
  private nodes: Map<string, LegalNode> = new Map();
  private edges: Map<string, LegalEdge> = new Map();
  private outEdges: Map<string, Set<string>> = new Map();
  private inEdges: Map<string, Set<string>> = new Map();
  private edgeCounter = 0;

  get nodeCount(): number {
    return this.nodes.size;
  }

  get edgeCount(): number {
    return this.edges.size;
  }

  addNode(node: LegalNode): void {
    if (this.nodes.has(node.id)) {
      throw new Error(`Node "${node.id}" already exists`);
    }
    this.nodes.set(node.id, node);
    this.outEdges.set(node.id, new Set());
    this.inEdges.set(node.id, new Set());
  }

  getNode(id: string): LegalNode | undefined {
    return this.nodes.get(id);
  }

  hasNode(id: string): boolean {
    return this.nodes.has(id);
  }

  removeNode(id: string): boolean {
    if (!this.nodes.has(id)) return false;

    // Remove all edges connected to this node
    const out = this.outEdges.get(id);
    if (out) {
      for (const edgeId of out) {
        const edge = this.edges.get(edgeId);
        if (edge) {
          this.inEdges.get(edge.target)?.delete(edgeId);
          this.edges.delete(edgeId);
        }
      }
    }
    const inc = this.inEdges.get(id);
    if (inc) {
      for (const edgeId of inc) {
        const edge = this.edges.get(edgeId);
        if (edge) {
          this.outEdges.get(edge.source)?.delete(edgeId);
          this.edges.delete(edgeId);
        }
      }
    }

    this.outEdges.delete(id);
    this.inEdges.delete(id);
    this.nodes.delete(id);
    return true;
  }

  getNodes(): LegalNode[] {
    return Array.from(this.nodes.values());
  }

  getNodesByType(type: NodeType): LegalNode[] {
    return this.getNodes().filter((n) => n.type === type);
  }

  addEdge(source: string, target: string, type: EdgeType, metadata: EdgeMetadata = {}): LegalEdge {
    if (!this.nodes.has(source)) {
      throw new Error(`Source node "${source}" not found`);
    }
    if (!this.nodes.has(target)) {
      throw new Error(`Target node "${target}" not found`);
    }

    const id = `e${++this.edgeCounter}`;
    const edge: LegalEdge = { id, source, target, type, metadata };
    this.edges.set(id, edge);
    this.outEdges.get(source)!.add(id);
    this.inEdges.get(target)!.add(id);
    return edge;
  }

  getEdge(id: string): LegalEdge | undefined {
    return this.edges.get(id);
  }

  removeEdge(id: string): boolean {
    const edge = this.edges.get(id);
    if (!edge) return false;

    this.outEdges.get(edge.source)?.delete(id);
    this.inEdges.get(edge.target)?.delete(id);
    this.edges.delete(id);
    return true;
  }

  getEdges(): LegalEdge[] {
    return Array.from(this.edges.values());
  }

  getEdgesByType(type: EdgeType): LegalEdge[] {
    return this.getEdges().filter((e) => e.type === type);
  }

  getOutEdges(nodeId: string): LegalEdge[] {
    const edgeIds = this.outEdges.get(nodeId);
    if (!edgeIds) return [];
    return Array.from(edgeIds).map((id) => this.edges.get(id)!).filter(Boolean);
  }

  getInEdges(nodeId: string): LegalEdge[] {
    const edgeIds = this.inEdges.get(nodeId);
    if (!edgeIds) return [];
    return Array.from(edgeIds).map((id) => this.edges.get(id)!).filter(Boolean);
  }

  getNeighbors(nodeId: string): LegalNode[] {
    const seen = new Set<string>();
    const result: LegalNode[] = [];

    for (const edge of this.getOutEdges(nodeId)) {
      if (!seen.has(edge.target)) {
        seen.add(edge.target);
        const node = this.nodes.get(edge.target);
        if (node) result.push(node);
      }
    }
    for (const edge of this.getInEdges(nodeId)) {
      if (!seen.has(edge.source)) {
        seen.add(edge.source);
        const node = this.nodes.get(edge.source);
        if (node) result.push(node);
      }
    }

    return result;
  }

  subgraph(nodeIds: string[]): LegalGraph {
    const sub = new LegalGraph();
    const idSet = new Set(nodeIds);

    for (const id of nodeIds) {
      const node = this.nodes.get(id);
      if (node) sub.addNode({ ...node, metadata: { ...node.metadata } });
    }

    for (const edge of this.edges.values()) {
      if (idSet.has(edge.source) && idSet.has(edge.target)) {
        sub.addEdge(edge.source, edge.target, edge.type, { ...edge.metadata });
      }
    }

    return sub;
  }

  toJSON(): { nodes: LegalNode[]; edges: LegalEdge[] } {
    return {
      nodes: this.getNodes(),
      edges: this.getEdges(),
    };
  }

  static fromJSON(data: { nodes: LegalNode[]; edges: LegalEdge[] }): LegalGraph {
    const graph = new LegalGraph();
    for (const node of data.nodes) {
      graph.addNode(node);
    }
    for (const edge of data.edges) {
      graph.addEdge(edge.source, edge.target, edge.type, edge.metadata);
    }
    return graph;
  }
}

// --- Helpers ---

export function createNode(id: string, type: NodeType, title: string, meta: Partial<NodeMetadata> = {}): LegalNode {
  return { id, type, metadata: { title, ...meta } };
}

export function createStatute(id: string, title: string, meta: Partial<NodeMetadata> = {}): LegalNode {
  return createNode(id, "statute", title, meta);
}

export function createCase(id: string, title: string, meta: Partial<NodeMetadata> = {}): LegalNode {
  return createNode(id, "case", title, meta);
}

export function createRegulation(id: string, title: string, meta: Partial<NodeMetadata> = {}): LegalNode {
  return createNode(id, "regulation", title, meta);
}

export function createConcept(id: string, title: string, meta: Partial<NodeMetadata> = {}): LegalNode {
  return createNode(id, "concept", title, meta);
}
