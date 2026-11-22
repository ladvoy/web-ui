# Admin UI behavior contract — 001-admin-ui

## Routes

| Path | Auth | Purpose |
|---|---|---|
| `/signin` | public | principal slug (+ PIN if children) |
| `/admin` | session | overview links |
| `/admin/proposals` | session + restricted if child | confirm/reject |
| `/admin/cards` | session | list |
| `/admin/cards/[slug]` | session | detail + add/delete facts |
| `/admin/audit` | session | audit list + filters |
| `/admin/wizard` | session | one-question steps |
| `/admin/settings` | session + restricted if child | export + delete project |

**Restricted** (children): proposals mutations, settings export/delete — require `pinUnlockedAt` in session (FR-004).

## Server actions (logical)

| Action | Brain calls | Notes |
|---|---|---|
| `signIn(slug, pin?)` | listPrincipals, listRoles | reject unknown; set cookie |
| `signOut()` | — | clear cookie |
| `confirmProposal(id)` | confirm | once |
| `rejectProposal(id)` | reject | once |
| `createFact(card, body)` | createFact | refresh card |
| `deleteFact(ref)` | deleteFact | soft-delete |
| `exportProject()` | export | download |
| `deleteProject(phrase)` | deleteProject | phrase must equal project slug |
| `listAudit(filters)` | readAudit | |
| `wizardAnswer(step, text)` | createFact pending | |

## Fail-closed

| Condition | Mutation calls |
|---|---|
| No session | 0 |
| Child without PIN unlock on restricted route | 0 |
| Unknown principal at sign-in | 0 |
| Delete phrase mismatch | 0 |

## Env example

See `env.example`.
