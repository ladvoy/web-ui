# Tasks: 001-admin-ui

**Ordering**: design done (spec → clarify → plan → this file). Fitness gate = Vitest goldens with stub brain (SC-001…006). Live Next dogfood optional.

**Rule**: failing golden first per story, then implement. Map FRs from `spec.md` / `contracts/admin-ui.md`.

## Phase 1 — Setup

- [x] **T001** Scaffold Next.js App Router + TS (`package.json`, `next.config.ts`, `tsconfig.json`, `src/app` layout) AGPL already in LICENSE
- [x] **T002** Add deps: `zod`, vitest, Testing Library; scripts `dev` / `build` / `start` / `test`
- [x] **T003** Tree per plan: `src/lib/{config,brain-client,session,pins}.ts`, `src/app/{signin,admin/...}`, `test/{golden,stubs}`
- [x] **T004** [P] Wire `.gitignore`, copy `contracts/env.example` → `.env.example`, README setup section

## Phase 2 — Foundational

- [x] **T005** `src/lib/config.ts` — zod env (`BRAIN_*`, `SESSION_SECRET`, `PRINCIPAL_PIN_*`)
- [x] **T006** `src/lib/brain-client.ts` — admin subset + recordable interface for stubs; pass `X-Brain-Principal` when acting
- [x] **T007** `src/lib/session.ts` — encrypted cookie get/set/clear (principal + pinUnlockedAt)
- [x] **T008** `src/lib/pins.ts` — children detection via roles + PIN verify from env
- [x] **T009** `test/stubs/brain.ts` — Carter-shaped principals/roles/cards/pending/audit
- [x] **T010** Admin layout session gate: no session → redirect `/signin`; restricted routes check PIN unlock
- [x] **T011** Sign-in page + server action (FR-002…004)

**Checkpoint**: foundation ready

## Phase 3 — US1 Proposals (P1) 🎯 MVP

- [x] **T012** [P] [US1] Golden `test/golden/proposals.test.ts` — confirm/reject once; pending labeling (FR-005…007, SC-001)
- [x] **T013** [US1] `/admin/proposals` UI + actions; pass T012

## Phase 4 — US2 Cards (P1)

- [x] **T014** [P] [US2] Golden `test/golden/cards.test.ts` — create with/without source; soft-delete; no durable fact file (FR-008…010, SC-003)
- [x] **T015** [US2] `/admin/cards` + `/admin/cards/[slug]`; pass T014

## Phase 5 — US3 Export / delete (P1)

- [x] **T016** [P] [US3] Golden `test/golden/settings.test.ts` — export GET; delete only after phrase (FR-011/012, SC-005)
- [x] **T017** [US3] `/admin/settings`; pass T016

## Phase 6 — US4 Audit (P2)

- [x] **T018** [P] [US4] Golden `test/golden/audit.test.ts` — rows === stub; filter query (FR-013)
- [x] **T019** [US4] `/admin/audit`; pass T018

## Phase 7 — US5 Wizard (P2)

- [x] **T020** [P] [US5] Golden `test/golden/wizard.test.ts` — one question/step; write via API (FR-014/015, SC-004)
- [x] **T021** [US5] `/admin/wizard`; pass T020

## Phase 8 — US6 Sign-in hardening + closeout

- [x] **T022** [P] [US6] Golden `test/golden/auth.test.ts` — no session zero mutations; unknown slug rejected; child PIN gate (FR-002…004, SC-002)
- [x] **T023** [P] Golden `test/golden/no_llm.test.ts` — zero model HTTP in admin actions (FR-017, SC-006)
- [x] **T024** Error states FR-016; empty project empty-states
- [x] **T025** README + quickstart alignment; `npm test` / `npm run build`
- [x] **T026** Update `AGENTS.md` progress; spec status → implemented locally
- [x] **T027** Spec sync pass before push request

## Dependencies

```
T001–T004 → T005–T011 → US1 → US2 → US3 → US4 → US5 → T022–T027
```

Solo order as above. MVP stop after US1 green if needed.

## Notes

- Admin token never in client bundles — verify in T022/T023 instrumentation.
- Push only after owner «ок».

