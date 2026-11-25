# Contributing to PocketShop

The full setup steps are in the PocketShop Developer Setup Guide. This page is the short version.

## Workflow

1. Pick a ticket in Jira and move it to **In Progress**.
2. Branch from `develop`: `feature/PS-12-counter-sale-screen` (or `fix/`, `chore/`).
3. Commit with Conventional Commits and the ticket key: `feat(sales): add counter sale screen (PS-12)`.
4. Keep your branch up to date by **merging** `develop` in (`git merge origin/develop` or **Update branch** on the PR). Never rebase. Run `pnpm install` after every merge.
5. Open a pull request into `develop`, fill in the template, and post the link in #code-review on Discord.
6. The team lead must approve every PR. After approval you can merge it. A new push after approval needs a new approval.

## Code layout

```
apps/mobile/
  app/          Routes only. Each file imports and renders one screen.
  features/     One folder per feature: screens, components, store, api, model, index.ts
  shared/       ui, lib (supabase.ts, db.ts, ids.ts), config, types, i18n
```

- A screen always flows **route -> screen -> store -> api -> Supabase or the local database**.
- Only `api/` files import `shared/lib/supabase.ts` or `shared/lib/db.ts`.
- Other code imports a feature only through its `index.ts`.
- Every query filters by `shop_id`. Sales, quick credit and credit payments go through the sync outbox.
- All user-facing text goes in `shared/i18n/locales` in English, Sinhala and Tamil.
- `features/products` is the reference slice. Copy its shape for new features.

The full coding rules are in [docs/CODING_GUIDELINES.md](docs/CODING_GUIDELINES.md). If you use a coding agent, give it that file with every feature request.

## Before you open a PR

```
pnpm lint
pnpm typecheck
pnpm test
```

All three must pass. If anything breaks in a new way, ask in #dev-help instead of guessing.
