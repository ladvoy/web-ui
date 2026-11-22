# web-ui

Next.js admin UI for the [Ladvoy brain](https://github.com/ladvoy/brain). Path **A** from L1 `architecture.md`:

```
owner → web-ui /admin → brain privileged plane (admin token on server)
  CRUD cards/facts · confirm/reject proposals · export/delete · audit · wizard
```

Login = principal slug (PIN for children). The admin token never ships to the browser. No UI-owned fact store. No LLM on the admin path.

## Status

`001-admin-ui` implemented locally. Fitness gate: `npm test` (12 goldens). `npm run build` green.

## Setup

```bash
npm install
npm test
npm run build
```

Live dogfood:

```bash
cp .env.example .env.local
# BRAIN_*, SESSION_SECRET, PRINCIPAL_PIN_* for children
npm run dev
```

Open `/signin` → principal `rose` → `/admin/proposals`.

## Layout

```
src/app/admin/   # proposals, cards, audit, wizard, settings
src/lib/         # AdminApp, brain client, session
test/golden/     # SC-001…006
specs/001-admin-ui/
```

## Vendored L1

- `source: project-specs@6ba0ddd` — constitution and glossary

## License

AGPL-3.0 — see [LICENSE](LICENSE).
