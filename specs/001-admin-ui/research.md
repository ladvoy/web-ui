# Research — 001-admin-ui

**Date**: 2026-11-22 | **Spec**: [spec.md](./spec.md)

All Technical Context unknowns resolved. No open `NEEDS CLARIFICATION`.

## R1 — Framework

- **Decision**: Next.js App Router (TypeScript) on Node ≥ 20, as named in L1 repo map.
- **Rationale**: L1 already commits the repo to Next.js; App Router matches server-first data fetching against the brain without a separate BFF.
- **Alternatives considered**: Vite SPA + separate API proxy (extra hop, easier to accidentally cache facts); Remix (fine, but L1 says Next.js).

## R2 — Brain client

- **Decision**: thin typed client in `src/lib/brain-client.ts` over `project-specs/contracts/brain.openapi.yaml` @ `6ba0ddd` — admin plane only for this slice (list/create cards & facts, proposals confirm/reject, export, delete project, audit, principals, roles, import optional).
- **Rationale**: same pattern as brain-mcp / butler-bot; no SDK package yet.
- **Alternatives considered**: generate full OpenAPI client now (heavier than needed for admin subset); call fetch ad hoc from each page (drift).

## R3 — Session / identity

- **Decision**: encrypted HTTP-only session cookie holding `{ principalSlug, pinUnlockedAt? }`. Admin token and brain URL live in server env only (`BRAIN_*`), never sent to the browser. Principal validated against `GET …/principals` at sign-in; children PIN checked against a deployment-configured map `PIN_<SLUG>` or a single `CHILD_PIN` for dogfood (v0 — not a password DB).
- **Rationale**: W2 login = principal; browser must not hold the project admin token (XSS would own the family memory).
- **Alternatives considered**: put admin token in localStorage (unsafe); full OAuth (out of birth scope); store PINs in brain (brain has no PIN field — channel concern).

## R4 — Child PIN source (v0)

- **Decision**: env `PRINCIPAL_PIN_<SLUG>=…` for children-role principals. UI never persists PINs. Missing PIN for a child principal → cannot complete restricted sign-in.
- **Rationale**: honest v0 until web-ui shares binding secrets with butler or a future identity service.
- **Alternatives considered**: reuse butler binding file (cross-repo coupling); skip child admin entirely (rejects FR-004).

## R5 — Testing

- **Decision**: Vitest + Testing Library for route/handler goldens; stub `BrainClient` recording calls (SC-001…006). Optional Playwright smoke later for dogfood — not the fitness gate.
- **Rationale**: assert API call discipline without a browser; matches butler's stub-first gate.
- **Alternatives considered**: Playwright-only (slower, flakier for call-log assertions); live brain in every test (good integration later, not birth gate).

## R6 — UI surface structure

- **Decision**: App routes under `/admin/*` behind session gate: proposals, cards, card detail, audit, export/delete settings, wizard. Sign-in at `/signin`. No public marketing site in this repo slice.
- **Rationale**: path A only; website repo stays separate per L1.
- **Alternatives considered**: mix landing + admin (wrong repo).

## R7 — Styling

- **Decision**: minimal CSS (CSS modules or one global file); no component marketplace; no purple-gradient AI aesthetic. Functional clarity over brand polish in birth.
- **Rationale**: birth is about API discipline; visual system can follow.
- **Alternatives considered**: full design system now (scope creep).
