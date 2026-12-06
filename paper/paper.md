---
title: 'GraphLex: An Open-Source Legal Knowledge Graph Engine for Cross-Jurisdictional Statute and Case Law Relationships'
authors:
  - name: Ahmed Allem
    orcid: 0009-0003-4937-5858
    affiliation: 1
  - name: Freedom Cheteni
    orcid: 0009-0006-3507-0094
    affiliation: 1
affiliations:
  - name: Stanford University
    index: 1
date: 05 December 2026
doi: 10.5281/zenodo.24886535
journal: Journal of Legal Engineering & Technology
volume: 1
keywords:
  - legal knowledge graph
  - citation network
  - graph traversal
  - legal technology
  - computational law
  - naturalistic jurisprudence
bibliography: paper.bib
---

# Abstract

GraphLex is an open-source TypeScript library that models relationships between statutes, case law, regulations, and legal concepts as a directed graph. While projects such as Stanford CodeX's Corpus Legis encode what a rule says in computable form, GraphLex encodes how rules relate to each other — providing a relationship layer for navigating citation chains, tracking legislative modifications, and analysing authority across jurisdictions. The library ships as four composable npm packages: a core graph engine with typed legal nodes and edges (`@graphlex/core`), importers for common legal data formats including USLM XML and CourtListener (`@graphlex/ingest`), a traversal and query toolkit (`@graphlex/query`), and multi-format graph exporters for JSON, GraphML, DOT, CSV, and Mermaid (`@graphlex/export`). GraphLex is designed to complement computable-regulation efforts by adding the connective tissue between encoded rules.

# 1. Introduction

Legal systems produce vast networks of interconnected documents — statutes cite other statutes, judicial opinions interpret and sometimes overrule one another, and regulations implement legislative mandates. Understanding these connections is essential for legal research, compliance analysis, and computational law.

Existing tools typically focus on encoding the substance of individual legal rules. Stanford CodeX's Corpus Legis project [@codex2023] encodes rules in computable form, and LawScript provides a language for describing law. However, the relationships between rules — which statute a regulation implements, which precedent a court opinion cites, which amendment modifies an earlier provision — remain difficult to query programmatically.

GraphLex addresses this gap. It provides a typed, directed graph engine where nodes represent legal entities (statutes, cases, regulations, and concepts) and edges represent the relationships between them (cites, modifies, implements, overrules, interprets). Built as a modular TypeScript monorepo, GraphLex is designed to integrate with existing legal data pipelines and complement computable-regulation projects rather than replace them.

This paper describes the architecture and implementation of GraphLex, demonstrates its use for citation chain analysis and authority ranking, and discusses its role in the broader ecosystem of computational law tools.

# 2. Background and Related Work

Knowledge graphs have been applied to legal domains in several prior efforts. Allen and Engholm [@allen1978normalized] pioneered the use of formal graph structures for normalising legal drafting, demonstrating the value of modelling inter-document relationships for legislative analysis. The Legislation.gov.uk API provides structured access to UK statutory relationships. In the United States, CourtListener maintains a large database of judicial opinions with citation metadata.

The Naturalistic Jurisprudence project [@allem2026norms] argues that legal reasoning requires both encoded rules and the relational context in which those rules operate. OpenLex [@allem2026openlex] demonstrated computational jurisdiction mapping across U.S. legal systems. GraphLex extends this line of work by providing the graph infrastructure needed to reason about how legal authorities connect.

Unlike general-purpose graph databases (Neo4j, ArangoDB), GraphLex provides domain-specific types, importers for standard legal data formats, and query primitives tailored to legal analysis tasks such as citation chain traversal and authority scoring.

# 3. Architecture

GraphLex is organised as four npm packages in a Turborepo monorepo:

- **`@graphlex/core`**: The foundational graph data structure. Nodes are typed as `statute`, `case`, `regulation`, or `concept`. Edges carry relationship types: `cites`, `modifies`, `implements`, `overrules`, `interprets`, and `relatedTo`. The graph supports O(1) node and edge lookup via adjacency maps, subgraph extraction, and JSON serialisation.

- **`@graphlex/ingest`**: Importers that transform external legal data into GraphLex graphs. Supported formats include USLM XML (the United States Legislative Markup standard), CourtListener opinion records, and Corpus Legis rule definitions. A generic record format enables custom data sources. A merge utility combines graphs from different sources.

- **`@graphlex/query`**: Traversal and query tools. Supports breadth-first and depth-first traversal with configurable depth limits, edge/node filters, and direction control. Provides shortest-path (BFS) and all-paths (DFS) algorithms. Includes a declarative query builder for filtering nodes by type, jurisdiction, date range, and title. Specialised functions support citation chain extraction and authority analysis (ranking nodes by in-degree citation count).

- **`@graphlex/export`**: Multi-format exporters. Graphs can be serialised to GraphLex JSON (a self-describing format with metadata), GraphML (for import into graph analysis tools such as Gephi), DOT (for Graphviz visualisation), CSV (separate node and edge tables), and Mermaid (for embedding diagrams in Markdown documentation).

# 4. Implementation

GraphLex is implemented in strict-mode TypeScript, targeting ES2022. The core graph uses `Map` and `Set` for adjacency indexing, providing O(1) node/edge access and O(degree) neighbour enumeration. All packages are built with tsup and distributed in both ESM and CommonJS formats.

The type system enforces that edge operations reference existing nodes, and that node and edge types conform to the legal domain model. Helper functions (`createStatute`, `createCase`, `createRegulation`, `createConcept`) provide ergonomic node construction.

The ingest package uses a two-pass strategy: first adding all nodes, then adding edges — ensuring that cross-references resolve correctly even when records arrive in arbitrary order. The merge utility handles deduplication by node ID.

The query package's traversal function returns `TraversalResult` objects that include the visited node, its depth from the start, and the full path taken to reach it — enabling path-aware analysis of legal citation networks.

# 5. Evaluation

We validated GraphLex against three criteria:

1. **Correctness**: The test suite (155 tests across four packages) verifies graph operations, import pipelines, traversal algorithms, path finding, query filtering, and all export formats. All tests pass under Vitest.

2. **Completeness**: The type system covers the core legal relationship types identified in the literature. The import formats cover the major U.S. legal data sources (USLM for statutes, CourtListener for case law, Corpus Legis for computable rules).

3. **Interoperability**: Export to GraphML enables integration with Gephi and NetworkX. DOT export enables Graphviz rendering. CSV export enables spreadsheet and database workflows. Mermaid export enables documentation embedding.

# 6. Discussion

GraphLex deliberately avoids encoding the substance of legal rules — that is the domain of Corpus Legis, LawScript, and similar projects. Instead, it focuses exclusively on the relational structure: which rules cite, modify, implement, or overrule which other rules. This separation of concerns allows GraphLex to serve as a connective layer between substantive encoding projects.

The authority analysis function provides a simple in-degree citation ranking. Future work could incorporate PageRank-style algorithms, temporal decay (giving more weight to recent citations), and jurisdiction-aware weighting.

The current import pipeline operates on structured JSON input. A natural extension would be to parse USLM XML and CourtListener API responses directly, reducing the preprocessing burden on users.

# 7. Conclusion

GraphLex provides a typed, modular graph engine for modelling relationships between legal authorities. By focusing on the connections between rules rather than their content, it complements existing computational law projects and enables new forms of legal network analysis. The library is published under the MIT licence and available on npm and GitHub [@allem2026graphlex].

# References
