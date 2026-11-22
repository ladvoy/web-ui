# Implementation Plan: Admin UI — portrait management

**Branch**: `001-admin-ui` | **Date**: 2026-11-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-admin-ui/spec.md` (clarify closed 2026-11-22).

## Summary

Next.js App Router admin UI for one family project: session = principal slug (PIN for children), all mutations via brain privileged OpenAPI, proposals ✓/✗, card CRUD, export/delete, audit, one-question wizard. No UI-owned fact store, no LLM on the admin path. Vitest goldens against a stub brain are the fitness gate.

## Technical Context

**Language/Version**: TypeScript on Node.js ≥ 20; Next.js App Router (version pinned at `create-next-app` / package.json)

**Primary Dependencies**:
- `next`, `react`, `react-dom` — App Router UI
- `zod` — env + form validation
- Node `fetch` — brain HTTP
- `vitest`, `@testing-library/react` — golden gate

**Storage**: none for family facts. Encrypted session cookie only. Env holds `BRAIN_*` and optional `PRINCIPAL_PIN_*`.

**Testing**: Vitest stub-brain call logs (SC-001…006). Live brain + browser = optional dogfood.

**Target Platform**: Node server (dev `next dev`; prod `next start` / container later in self-host)

**Project Type**: web application (admin SPA/SSR hybrid)

**Performance Goals**: admin list/detail p95 dominated by brain; UI overhead negligible. No SSR of entire Carter export into HTML.

**Constraints**: never bypass brain API (W1); never put admin token in the browser; never auto-confirm proposals; never call LLM in admin routes; one question per wizard step

**Scale/Scope**: one project per deployment; dozens of cards; v0 without OAuth/multi-tenant

## Brain touchpoints (admin plane)

| Call | When |
|---|---|
| `GET/POST …/principals`, `GET …/roles` | sign-in validation, child detection |
| `GET/POST …/proposals` confirm/reject | US1 |
| `GET/POST/PATCH/DELETE …/cards`, `…/facts` | US2 |
| `GET …/export`, `DELETE …/project` | US3 |
| `GET …/audit` | US4 |
| `POST …/facts` (pending / interview source) | US5 wizard |
| `POST …/import` | optional setup (not a user-story MVP blocker) |

Contract: `project-specs/contracts/brain.openapi.yaml` @ `6ba0ddd`. Acting principal sent as `X-Brain-Principal` on privileged calls when the brain expects it for audit; if the live API attributes via token only, still record principal in UI session and pass header when supported.

## Constitution Check

- I6 export/deletion — FR-011/012. ✓
- I10 no UI memory — FR-001, W1. ✓
- I12 one question — FR-014, W3. ✓
- W1 never bypass API — FR-001. ✓
- W2 login = principal — FR-002…004. ✓
- W6 no auto-confirm — FR-005…007. ✓
- W7 no LLM in admin — FR-017. ✓

**No violations.**

## Project Structure

### Documentation (this feature)

```text
specs/001-admin-ui/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
package.json
next.config.ts
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx              # redirect → /admin or /signin
│   ├── signin/page.tsx
│   └── admin/
│       ├── layout.tsx        # session gate
│       ├── page.tsx          # overview
│       ├── proposals/page.tsx
│       ├── cards/page.tsx
│       ├── cards/[slug]/page.tsx
│       ├── audit/page.tsx
│       ├── wizard/page.tsx
│       └── settings/page.tsx # export + delete
├── lib/
│   ├── config.ts
│   ├── brain-client.ts
│   ├── session.ts
│   └── pins.ts
└── components/               # small presentational pieces
test/
├── golden/
└── stubs/brain.ts
```

**Structure Decision**: single Next.js app; server components + server actions call `BrainClient`; browser never sees admin token.

## Complexity Tracking

> None.
