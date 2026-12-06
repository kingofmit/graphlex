# Contributing to GraphLex

Thank you for your interest in contributing to GraphLex.

## Getting Started

1. Clone the repository: `git clone https://github.com/kingofmit/graphlex.git`
2. Install dependencies: `pnpm install`
3. Build all packages: `pnpm build`
4. Run all tests: `pnpm test`

## Project Structure

GraphLex is a monorepo with packages in `packages/`:

| Package | Description |
|---------|-------------|
| `@graphlex/core` | Graph data model — nodes (statute, case, regulation, concept) and edges (cites, modifies, implements, overrules) |
| `@graphlex/ingest` | Importers for USLM XML, CourtListener, and Corpus Legis |
| `@graphlex/query` | Graph traversal, path finding, query builder, authority analysis |
| `@graphlex/export` | Export to JSON, GraphML, DOT, CSV, Mermaid |

## Development

```bash
pnpm dev        # Watch mode
pnpm test       # Run tests
pnpm lint       # Lint
pnpm build      # Production build
```

## Pull Requests

- Fork the repo and create a feature branch
- Write tests for new functionality
- Ensure all tests pass: `pnpm test`
- Submit a PR with a clear description

## Code Style

- TypeScript strict mode
- No `any` types
- Prefer explicit return types on exported functions

## Reporting Issues

Open an issue on GitHub with steps to reproduce.

## Security

Report security vulnerabilities to allem.ahmed@gmail.com. Do not open a public issue.
