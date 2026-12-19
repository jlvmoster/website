# Architecture Decision Records

Repo-level architecture and code decisions live in git under `docs/adr/ADR-XXXX-<slug>.md`.

Use an ADR only for a structural or hard-to-reverse choice. Routine implementation notes stay in code, comments, or pull requests.

## Template

MADR 4.0.0 minimal:

```markdown
---
id: ADR-XXXX
status: proposed
date: YYYY-MM-DD
decider: repository owner
affects: []
superseded_by:
---

# ADR-XXXX: Short title

## Context

What problem or constraint requires a decision.

## Decision

The choice that was made, and why.

## Rejected Alternatives

Options that were considered and ruled out. Documenting them prevents the same options from being re-proposed later.

## Consequences

What becomes easier, harder, or newly required after this decision.
```

`status` is one of: `proposed`, `accepted`, `rejected`, `superseded`.

## Governance and immutability

- **High bar.** Only structural or hard-to-reverse choices warrant an ADR.
- **Owner-only ratification.** Only the repository owner moves an ADR from `proposed` to `accepted`.
- **Immutability once accepted.** Never edit an accepted ADR's body. To supersede it, create a new ADR, prepend a `Superseded by` banner to the old ADR, and update its frontmatter (`status: superseded`, `superseded_by`).
