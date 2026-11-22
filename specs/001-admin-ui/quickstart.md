# Quickstart — web-ui (001-admin-ui)

## Prerequisites

- Node.js ≥ 20
- Optional: running brain with Carter imported (live dogfood only)

## 1. Install & golden gate

```bash
cd web-ui
npm install
npm test
```

Expected: all `test/golden/*` green (stub brain; no browser required).

## 2. Dev server (live brain)

```bash
cp specs/001-admin-ui/contracts/env.example .env.local
# fill BRAIN_* and SESSION_SECRET
npm run dev
```

Open `http://localhost:3000/signin` → principal `rose` → `/admin/proposals`.

## 3. Manual checks

1. No session → `/admin/proposals` redirects to sign-in; zero confirms.
2. Confirm/reject a pending fact; refresh shows brain state.
3. Export downloads JSON; delete requires typing project slug.
4. Wizard: one question per step.

## 4. Fitness gate before push

`npm test` green. Live dogfood optional.
