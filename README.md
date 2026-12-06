<p align="center">
  <img src=".github/GraphLex.png" alt="GraphLex" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/org/graphlex"><img src="https://img.shields.io/npm/v/@graphlex/core?label=npm" alt="npm" /></a>
  <a href="https://doi.org/10.5281/zenodo.24886535"><img src="https://zenodo.org/badge/DOI/10.5281/zenodo.24886535.svg" alt="DOI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <img src="https://img.shields.io/badge/typescript-strict-blue" alt="TypeScript" />
</p>

<p align="center">
  <a href="https://naturalisticjurisprudence.com/projects/graphlex" rel="noopener">Website</a> &middot;
  <a href="./CONTRIBUTING.md">Contributing</a>
</p>

Legal knowledge graph engine for connected law.

GraphLex maps relationships between statutes, case law, regulations, and legal concepts across jurisdictions. It encodes **how rules relate to each other** — citation chains, legislative modifications, regulatory implementations, and judicial overrulings — as a navigable directed graph.

Designed to complement Stanford CodeX's Corpus Legis project: Corpus Legis encodes what a rule says; GraphLex encodes how rules connect.

Part of [A Naturalistic Jurisprudence](https://naturalisticjurisprudence.com) by [Ahmed Allem](https://kingallem.com).

## Quick Start

```bash
pnpm install
pnpm build
pnpm test
```

## Packages

| Package | Description |
|---------|-------------|
| [`@graphlex/core`](./packages/core) | Graph data model — node types (statute, case, regulation, concept) and edge types (cites, modifies, implements, overrules) |
| [`@graphlex/ingest`](./packages/ingest) | Importers for USLM XML, CourtListener, and Corpus Legis data formats |
| [`@graphlex/query`](./packages/query) | Graph traversal (BFS/DFS), path finding, query builder, citation chain analysis, authority ranking |
| [`@graphlex/export`](./packages/export) | Export subgraphs to JSON, GraphML, DOT (Graphviz), CSV, and Mermaid |

## Example

```typescript
import { LegalGraph, createStatute, createCase } from "@graphlex/core";
import { shortestPath, citationChain } from "@graphlex/query";

const graph = new LegalGraph();
graph.addNode(createStatute("usc-42-1983", "42 U.S.C. § 1983"));
graph.addNode(createCase("monroe", "Monroe v. Pape (1961)"));
graph.addNode(createCase("monell", "Monell v. Dept. of Social Services (1978)"));

graph.addEdge("monroe", "usc-42-1983", "interprets");
graph.addEdge("monell", "monroe", "cites");
graph.addEdge("monell", "usc-42-1983", "interprets");

// Trace citation chain from Monell
const chain = citationChain(graph, "monell");
// → Monell → Monroe → (terminus)

// Shortest path
const path = shortestPath(graph, "monell", "usc-42-1983");
// → ["monell", "usc-42-1983"]
```

## Demo

```bash
pnpm demo
```

Runs the full **Evolution of Digital Privacy** demo — 9 Supreme Court cases, 5 statutes, 2 regulations, 3 concepts — demonstrating all four packages with real U.S. legal data. Exports to JSON, GraphML, DOT, CSV, and Mermaid in `examples/`.

## Examples

| Example | Description |
|---------|-------------|
| [`examples/quickstart`](./examples/quickstart) | 30-line starter — build a graph, query it, export it |
| [`examples/privacy-law`](./examples/privacy-law) | Full Fourth Amendment demo with 19 entities and 39 relationships |
| [`examples/playground.html`](./examples/playground.html) | Interactive browser visualization with node explorer |

### Interactive Playground

Open `examples/playground.html` in a browser to explore the privacy law knowledge graph interactively. Click any node to see its relationships, citation chain, and authority ranking.

```bash
npx http-server examples -p 8787 -o /playground.html
```

## Paper

The research paper is in [`paper/paper.md`](./paper/paper.md) (JOSS format).

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE) &copy; 2026 Ahmed Allem
