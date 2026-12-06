# The Evolution of Digital Privacy

A GraphLex example tracing how Fourth Amendment protection expanded from physical wiretaps to digital records across 90 years of Supreme Court jurisprudence.

## Run

```bash
npm install
npx tsx index.ts
```

## What it builds

A knowledge graph with 19 real legal entities and 39 relationships:

- **9 Supreme Court cases** — Olmstead (1928) through Carpenter (2018)
- **5 federal statutes** — Fourth Amendment, Wiretap Act, FISA, Stored Communications Act, Pen Register Act
- **2 regulations** — 28 CFR Part 23, 47 CFR § 1.4000
- **3 legal concepts** — Reasonable Expectation of Privacy, Third-Party Doctrine, Exclusionary Rule

## What it demonstrates

- **Ingest**: CourtListener, USLM, Corpus Legis, and generic record importers merged into one graph
- **Query**: Date filtering, citation chains, all-paths search (26 paths from Carpenter to Olmstead), authority ranking
- **Export**: JSON, GraphML (Gephi), DOT (Graphviz), CSV, Mermaid — all written to `output/`

## Key finding

Katz v. United States (1967) is the most-cited authority in the graph with 6 citations — it established the "reasonable expectation of privacy" test that overruled Olmstead's trespass doctrine and anchors all modern digital privacy jurisprudence.
