## Ticket

PS-

## What changed

<!-- One or two sentences. Add screenshots for any screen change. -->

## Before asking for review

- [ ] Merged the latest `develop` into my branch and ran `pnpm install`
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm test` pass locally
- [ ] Airplane-mode test done (only if sales, naya or sync changed)
- [ ] Develop Build run on my branch (only if I added a package with native code)

## Reviewer checklist

- [ ] Route file in `app/` is thin: it only imports and renders a screen
- [ ] `model/`: field names and validation match the PRD
- [ ] `api/`: every query filters by `shop_id` and returns `{ data, error }`; sales go through the outbox
- [ ] `store/`: calls `api/` only and handles loading and error state
- [ ] `screens/`: uses `shared/ui`, handles loading, empty and error states, and all text is in `shared/i18n` in English, Sinhala and Tamil
- [ ] Database changes are new migration files with RLS and a test
- [ ] Tests cover any non-trivial logic
- [ ] No `console.log`, no commented-out code, no em dashes, no library outside the approved stack
