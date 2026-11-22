# Feature Specification: Admin UI — portrait management over the brain API

**Feature Branch**: `001-admin-ui`

**Created**: 2026-11-22

**Status**: Implemented locally — 2026-11-22 (golden gate green; awaiting push «ок»)

**Input**: Kanban 1.5 (web-ui spec + skeleton). L1 `architecture.md` path A, `contracts/brain.openapi.yaml`, invariants 6, 10, 12. Brain admin + context APIs are green; this spec does not change them.

## Clarifications

### Session 2026-11-22

- Q: Confirm birth-spec assumptions (one project per deployment; sign-in = principal slug + children PIN; no web chat; Next.js deferred to plan; children PIN gates confirm/reject/export/delete)? → A: Accepted (Boris «ok»).
- Q: Critical functional ambiguities remaining? → A: None; stack and session cookie mechanics are plan decisions.

## Position in the system

Per the L1 skeleton (`architecture.md`, approved): web-ui is the **management surface**. It knows that login equals a principal. It never bypasses the brain API and never holds family facts as its own database.

Path A, and the only path this birth spec covers:

owner (or other signed-in principal with admin access) → web-ui → brain privileged plane (project admin token + acting principal) → CRUD / proposals ✓✗ / export / deletion / audit views.

Messenger answering (path M) and MCP answering (path C) are out of scope. This UI may later offer a read-only "ask" view via `/context`; that is not part of the birth slice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Owner reviews and decides pending proposals (Priority: P1)

Rose opens the admin UI, sees pending candidate facts (from ingestion or butler propose), and confirms or rejects each one. Confirmed facts become knowledge; rejected ones stay rejected and do not reappear as fresh proposals. Nothing is confirmed without her explicit action.

**Why this priority**: without a trustworthy ✓/✗ loop the write path of the product is unfinished; butler and ingestion already create pendings.

**Independent Test**: against a stub brain seeded with two pending facts, confirm one and reject one; assert the exact admin API calls and that the UI list no longer offers them as pending.

**Acceptance Scenarios**:

1. **Given** pending facts exist for the project, **When** the owner opens the proposals view, **Then** each pending item shows its text, card, and provenance without presenting it as confirmed knowledge.
2. **Given** a pending fact, **When** the owner confirms it, **Then** the UI calls the brain confirm endpoint once and the item leaves the pending list.
3. **Given** a pending fact, **When** the owner rejects it, **Then** the UI calls the brain reject endpoint once and the item is not offered again as a new pending.
4. **Given** any proposal action, **When** the brain returns an error, **Then** the UI shows a failure state and does not claim the action succeeded.

---

### User Story 2 — Owner browses and edits portrait cards (Priority: P1)

The owner lists cards, opens a card, adds or corrects a fact (with source), and soft-deletes a mistaken fact. Every mutation goes through the brain API. The UI does not keep a second copy of the card after the session.

**Why this priority**: day-to-day memory maintenance is the admin panel's core job.

**Independent Test**: stub brain with Carter-shaped cards; create a fact with source → appears confirmed path; create without source → pending; soft-delete → gone from the card view; assert no local durable fact store files.

**Acceptance Scenarios**:

1. **Given** an imported Carter project, **When** the owner opens card `fred`, **Then** the UI shows the card's facts as returned by the brain (including visibility labels), without calling a model.
2. **Given** a card, **When** the owner adds a fact with a source, **Then** the UI posts to the brain and refreshes from the API response.
3. **Given** a card, **When** the owner adds a fact without a source, **Then** the UI treats it as pending (brain FR-006) and shows it as a candidate, not as knowledge.
4. **Given** a fact, **When** the owner deletes it, **Then** the UI calls soft-delete and the fact no longer appears in the card's active list.
5. **Given** the session ends, **When** the app restarts, **Then** no card or fact content remains except what the brain still serves (no parallel store).

---

### User Story 3 — Owner exports or deletes the project (Priority: P1)

The owner downloads a conforming project export and, separately, can delete the entire project after an explicit confirmation. Deletion is irreversible from the UI's point of view and requires typing a confirm phrase.

**Why this priority**: invariant 6 — data belongs to the family; D7 must be operable without a support ticket.

**Independent Test**: export button triggers `GET …/export` and offers the JSON download; delete requires confirm phrase then `DELETE` project; cancel leaves the project intact.

**Acceptance Scenarios**:

1. **Given** an existing project, **When** the owner requests export, **Then** the UI fetches the brain export and provides the JSON file without altering project data.
2. **Given** the delete flow, **When** the owner cancels or fails the confirm phrase, **Then** no delete call is made.
3. **Given** the delete flow, **When** the owner confirms, **Then** the UI calls project delete once and then shows a signed-out / empty state with no residual card list from cache.

---

### User Story 4 — Owner reads the audit log (Priority: P2)

The owner opens an audit view filtered by time or kind and sees what was assembled or mutated — enough to answer "why did the butler say that?" without reading the database.

**Why this priority**: audit is constitutionally mandatory; the UI makes it inspectable.

**Independent Test**: stub audit entries; filters change the query params to the brain audit endpoint; UI never invents audit rows.

**Acceptance Scenarios**:

1. **Given** audit entries exist, **When** the owner opens audit, **Then** rows match the brain response (actor, kind, object, time).
2. **Given** a filter (e.g. kind=assembly), **When** applied, **Then** the UI requests that filter from the brain and does not filter only client-side against a stale full dump if the API supports the filter.

---

### User Story 5 — Onboarding wizard asks one question at a time (Priority: P2)

A new family runs a short wizard driven by open questions (or a fixed starter set when open questions are empty). Each screen asks exactly one question; answers become pending facts via the API (interview source). The wizard never dumps a multi-field census form as the primary path.

**Why this priority**: product activation; invariant 12. Can ship after proposal/card MVP.

**Independent Test**: wizard with three questions advances one per turn; submitting creates pending facts; skipping is allowed without inventing answers.

**Acceptance Scenarios**:

1. **Given** the wizard starts, **When** a step is shown, **Then** exactly one question is required on that step.
2. **Given** an answer, **When** the owner continues, **Then** the UI posts a pending fact (or structured write) through the brain and advances to the next single question.
3. **Given** the owner skips a question, **When** they proceed, **Then** no fabricated answer is stored.

---

### User Story 6 — Sign-in establishes the principal (Priority: P2)

The operator configures the UI with the brain URL and admin token for the deployment (v0: one project per deployment). Sign-in picks or enters the principal slug that already exists in the project (plus PIN if that principal is in the children role). Unauthenticated users cannot reach admin mutations.

**Why this priority**: identity is the channel's job; for web, login is that channel. Full SaaS registration (email magic links, multi-tenant billing) is out of scope for birth.

**Independent Test**: without session, admin routes refuse; with principal `rose` and valid token, proposals load; with unknown principal slug, UI refuses rather than inventing one.

**Acceptance Scenarios**:

1. **Given** no session, **When** an admin URL is opened, **Then** the UI asks for sign-in and makes no privileged mutation calls.
2. **Given** a principal slug listed by the brain, **When** signed in, **Then** subsequent admin calls attribute that principal (header or documented equivalent).
3. **Given** a slug not in the project, **When** sign-in is attempted, **Then** the UI rejects it and stores no session.
4. **Given** a children-role principal, **When** signing in, **Then** a PIN is required before admin views that the product marks as restricted (same honest limit as butler).

---

### Edge Cases

- Brain unreachable → clear error; no fake cards from cache presented as live truth.
- 401/403 from brain → session cleared or re-auth; no retry loop that spams mutations.
- Empty project (no cards) → empty states with a path to import or wizard, not a crash.
- Concurrent confirm of the same proposal → brain wins; UI refreshes and shows the outcome.
- Very long fact text → still submitted in full; UI does not silently truncate before the API.
- Export of a large project → download progress/failure visible; no partial file claimed as complete without the HTTP success.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: WHEN any card, fact, proposal, export, or delete action is performed, THE SYSTEM SHALL call the corresponding brain privileged endpoint and SHALL NOT persist family facts in a UI-owned database.
- **FR-002**: WHEN the user is not signed in, THE SYSTEM SHALL block admin mutation views and SHALL NOT send privileged mutation requests.
- **FR-003**: WHEN the user signs in with a principal slug, THE SYSTEM SHALL accept it only if the brain lists that principal; unknown slugs SHALL be rejected.
- **FR-004**: WHEN a children-role principal signs in, THE SYSTEM SHALL require a PIN before opening restricted admin views.
- **FR-005**: WHEN pending proposals are listed, THE SYSTEM SHALL present them as candidates, not as confirmed knowledge.
- **FR-006**: WHEN the owner confirms a pending fact, THE SYSTEM SHALL call the brain confirm endpoint exactly once per user action.
- **FR-007**: WHEN the owner rejects a pending fact, THE SYSTEM SHALL call the brain reject endpoint exactly once per user action.
- **FR-008**: WHEN the owner creates a fact without a source, THE SYSTEM SHALL allow the brain to store it as pending and SHALL show it as pending in the UI.
- **FR-009**: WHEN the owner creates a fact with a source, THE SYSTEM SHALL post it through the brain and refresh the card from the API.
- **FR-010**: WHEN the owner deletes a fact, THE SYSTEM SHALL call soft-delete and SHALL refresh so the fact is absent from the active list.
- **FR-011**: WHEN the owner requests export, THE SYSTEM SHALL fetch the brain export and provide the file without mutating project data.
- **FR-012**: WHEN the owner deletes the project, THE SYSTEM SHALL require an explicit confirm phrase and only then call project delete once.
- **FR-013**: WHEN audit is opened, THE SYSTEM SHALL display rows from the brain audit API and SHALL NOT invent audit entries.
- **FR-014**: WHEN a wizard step is shown, THE SYSTEM SHALL require at most one question on that step.
- **FR-015**: WHEN a wizard answer is submitted, THE SYSTEM SHALL write through the brain API (pending/interview) and SHALL NOT keep the answer as UI-only memory after success.
- **FR-016**: WHEN the brain returns an error for a user action, THE SYSTEM SHALL show failure and SHALL NOT show a success state.
- **FR-017**: WHEN the admin UI loads data, THE SYSTEM SHALL NOT call an LLM to render or transform portrait content (W7).

### Requirement checks

| Requirement | Observable check |
|---|---|
| FR-001, FR-008…010 | stub brain call log; no durable `data/*.json` fact store after tests |
| FR-002…004 | unauthenticated / unknown slug / child without PIN → zero mutation calls |
| FR-005…007 | pending labeling; one confirm/reject call per click |
| FR-011…012 | export GET; delete only after phrase |
| FR-013 | audit rows === stub payload |
| FR-014…015 | wizard step has one question; write via API |
| FR-016…017 | error UI; zero model HTTP calls in admin paths |

### Key Entities *(include if feature involves data)*

- **Session**: signed-in principal slug (+ PIN unlock for children). Not a fact store. Held in secure cookie/session storage only.
- **Deployment config**: brain base URL + admin token for this single-project v0 deployment. Operator-supplied; not committed.
- **Proposal (view)**: UI projection of a brain pending fact.
- **Card (view)**: UI projection of a brain card + facts; always refreshable from API.
- **Wizard step**: one question, optional skip, maps to a write through the API.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the stub suite, 100% of confirm/reject/create/delete/export actions produce exactly the expected brain calls and zero extra privileged mutations.
- **SC-002**: With no session, 100% of admin mutation routes produce zero privileged mutation calls.
- **SC-003**: After a successful test run, the workspace contains no durable file that stores Carter fact texts outside the stub brain.
- **SC-004**: Wizard fixture advances three steps with exactly one question visible per step.
- **SC-005**: Delete-project fixture makes zero delete calls until the confirm phrase matches; one call after.
- **SC-006**: Admin path instrumentation records zero LLM/provider HTTP calls during golden runs.

## Assumptions

- v0 is **one deployment = one project** (same as brain/butler). Multi-tenant SaaS registration and billing are out of scope.
- Sign-in v0 is principal slug (+ PIN for children) against the brain's principal list, with the admin token in deployment config — not email/OAuth yet.
- "Restricted admin views" for children default to: proposals confirm/reject, project delete, and export. Card browse may be allowed; exact matrix can be tightened in clarify.
- Import of a full Carter JSON may be an admin action via the existing brain import endpoint; if not in P1 stories, it remains available as a setup step outside the wizard.
- Natural-language chat in the web UI is out of scope for `001-admin-ui` (butler-bot covers path M).
- Stack (Next.js App Router, etc.) is a plan decision; this spec stays technology-agnostic except where L1 already names Next.js as the intended repo contents.
- Visual design system is out of scope for birth requirements; accessibility of critical actions (confirm/reject/delete) must remain keyboard-operable — detail in plan.
- Out of scope: MCP settings UI, Telegram binding UI (butler operator commands cover v0), ingestion upload UI (can be a fast follow), company presets, i18n beyond the owner's browser language for chrome strings.
