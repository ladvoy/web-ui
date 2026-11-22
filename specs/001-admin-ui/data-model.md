# Data Model — 001-admin-ui (Phase 1)

**Date**: 2026-11-22 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

The brain owns all portrait entities. This document lists **UI-local** session/config shapes only.

## Session (cookie, server-side encrypted)

| Field | Type | Rules |
|---|---|---|
| `principalSlug` | string | must exist in brain principals at sign-in |
| `pinUnlockedAt` | ISO string \| null | set when children PIN succeeds; cleared on sign-out |
| `signedInAt` | ISO string | audit/debug |

No fact texts, card payloads, or admin tokens in the cookie.

## Deployment config (env)

| Var | Required | Meaning |
|---|---|---|
| `BRAIN_BASE_URL` | yes | brain origin |
| `BRAIN_PROJECT_ID` | yes | project slug |
| `BRAIN_ADMIN_TOKEN` | yes | privileged plane (server only) |
| `SESSION_SECRET` | yes | cookie encryption (≥32 chars) |
| `PRINCIPAL_PIN_<SLUG>` | for each child who may sign in | plaintext PIN at rest in env only (ops secret) |

## View models (ephemeral, from API)

- **ProposalView** — pending fact fields from brain list
- **CardView** — card + facts from brain get/list
- **AuditRowView** — audit entry from brain
- **WizardStep** — `{ id, questionText, targetCard? }` derived from open_questions or a built-in starter list when empty

## Forbidden local stores

SQLite/JSON/IndexedDB/localStorage holding fact text, visibility, or audit. Form drafts may live in React state until submit; on success they are discarded.
