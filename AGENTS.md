# AGENTS.md — web-ui (L2 layer)

Shared project truth (L1): `git@github.com:ladvoy/project-specs.git` (branch `main`).
When in doubt — read L1: `product/vision.md`, `invariants.md`, `glossary.md`, `contracts/`, `adr/`, `architecture.md`, `roadmap.md`.

## Session rules

1. Read `.specify/memory/constitution.md` **before any design or implementation decision**.
2. The vendored copies below are **read-only**: edit L1, then re-vendor (copy + bump the `source:` commit) in all repos (checklist in L1 README).
3. Component behavior specs live in **this repo** (Spec Kit under `specs/`, later OpenSpec under `openspec/`) — never in project-specs.
4. Requirements are written in EARS notation — each maps 1:1 to a UI/channel golden or contract test. Isolation of fact text stays in `brain`; this repo asserts the UI never invents or caches facts outside the API.
5. Workflows: Spec Kit for component birth; OpenSpec for steady-flow changes. Current progress: `001-admin-ui` implemented; `npm test` 12/12; push only after owner «ок».
6. License: AGPL-3.0. Never commit family data, project tokens, or session secrets.
7. **Workflow order**: design first (spec → plan → tasks, approved by the owner), then implementation; **pushing to the remote happens as a separate step only after the owner's explicit approval** — local commits are fine at any time.
8. Wire identity is `X-Brain-Principal` (L1 contracts). Login establishes the principal; the UI does not invent principals the brain does not have.
9. The UI **never bypasses the brain API** — no parallel store of cards/facts, no client-side "temporary memory" that outlives a form draft.

## Vendored from L1

- `source: project-specs@6ba0ddd` — `invariants.md` → `.specify/memory/constitution.md` (plus web-ui component articles)
- `source: project-specs@6ba0ddd` — `glossary.md` → `docs/glossary.md`
