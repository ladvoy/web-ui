# Web-ui Constitution — Ladvoy management UI

`source: project-specs@6ba0ddd` (invariants.md) + component articles.
Read before any design or implementation decision. Re-vendor when L1 changes (see L1 README checklist). Any session violating the constitution is wrong, even if the result works.

## Core Principles (vendored L1 invariants — immutable)

### Privacy and access

1. **Isolation at input only.** Passing restricted facts to an LLM with an instruction "don't mention this" is forbidden. The audience filter is deterministic code before the model; the model never sees what it must not see.
2. **Fail-closed.** A fact without declared rights is visible to the owner only.
3. **Children's secrets are never retold to adults; adults' secrets are never revealed to children.** Retelling happens only at the owner's will (`sharing: hold` + `disclosure_hint`). The secret's owner is notified when someone else asks about it.
4. **The single exception is safety**: `safety_topics` (self-harm, violence, threat to life) break privacy and notify guardians. The exception is explicit, rare, and publicly documented in the charter.
5. **Every assembly and every write goes to audit.** An answer without a verifiable "what was included and why" does not conform.

### Data

6. **The data belongs to the family.** Full export (spec-compliant JSON + md projection) and full deletion — any time, no support ticket.
7. **Self-hosting is a day-one right.** The open server runs at home with full functionality; the cloud sells the absence of ops, not features.
8. **Cloud — data in Russia, 152-FZ compliance.**

### Architecture

9. **The brain never calls an LLM.** Context assembly is deterministic code; the model is chosen and paid for by the client. The brain is provider-agnostic.
10. **The project DB is the only source of truth; all writers go through the API.** Channels and UI store no memory.
11. **Model routing is per actor** (everyone pays for their own model, or a shared family key with a limit).
12. **One clarifying question per turn** — the limit of user patience.

### Licensing and brand

13. Format spec — MIT; documentation — CC-BY-4.0; core, bot, UI — AGPL-3.0; SDK and MCP — MIT; cloud and add-on services — proprietary. Brand and user data are not opened.
14. Format changes go through a spec change (semver) with example migration; code follows the spec, not the other way around.

## Component Articles (web-ui)

- **W1. The UI never bypasses the brain API.** Every create, update, confirm, reject, export, and delete goes through the published OpenAPI. There is no parallel fact store, no "offline memory", and no silent merge of drafts into knowledge without an API call.
- **W2. Login is the principal.** The signed-in account maps to exactly one principal slug known to the project. The UI does not invent principals. Child accounts use a PIN gate before privileged or sensitive views that the product marks as adult-only.
- **W3. Wizards ask at most one question per turn** (invariant 12). Onboarding and open-question flows never dump a form of many fields as the primary path.
- **W4. Admin mutations are attributable.** Every write the UI triggers carries the acting principal (or the documented service role) so the brain can audit it. The UI does not offer anonymous privileged writes.
- **W5. Export and deletion are first-class.** The owner can export a conforming project and delete the project through the UI without a support ticket (invariant 6).
- **W6. Proposals are not knowledge until confirmed.** Pending facts are shown as candidates; confirm/reject are explicit actions. The UI does not auto-confirm.
- **W7. No LLM in the admin path for v0.** Portrait management and audit views do not call a model. Natural-language answering stays in butler-bot / MCP clients.

## Governance

Constitution supersedes all other practices. Invariants (1–14) change only via an ADR in L1; then re-vendor here. Component articles (W1–W7) change via an ADR in this repo. All PRs and reviews must verify compliance.

**Version**: 1.0.0 | **Ratified**: 2026-11-22 | **Last Amended**: 2026-11-22
