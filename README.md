# PocketShop

A shop management app for small Sri Lankan retail shops: counter sales that work offline, a product catalogue, stock tracking, a digital naya (credit) book and owner reports, in English, Sinhala and Tamil.

## Quick start

Requires Node 24 (see `.nvmrc`) and pnpm 10.

```
pnpm install
cp apps/mobile/.env.example apps/mobile/.env.local   # then fill in the values
pnpm start
```

Then press `a` for Android, `i` for iOS or `w` for web, or scan the QR code with Expo Go.

## Local database (Supabase)

Each developer runs their own Supabase in Docker. Install Docker Desktop and start it first. The Supabase CLI comes with `pnpm install`, so you do not install it globally.

```
pnpm db:start    # first run downloads the images and can take about 10 minutes
pnpm db:reset    # rebuild from supabase/migrations and load supabase/seed.sql
pnpm db:test     # pgTAP tests in supabase/tests (RLS and roles)
pnpm db:types    # regenerate apps/mobile/shared/types/database.ts after a migration
pnpm db:stop
```

`pnpm db:start` prints the API URL and the publishable key for `apps/mobile/.env.local`. Seed logins: `owner@pocketshop.test` and `assistant@pocketshop.test`, both with the password `password123`. They exist only in your local database.

Database rules: every change is a new file from `pnpm supabase migration new <name>`, never an edit to an old one. Every table has RLS enabled in the same migration (a test fails otherwise). Nobody changes the cloud database by hand; the team lead applies migrations to it.

Commands run against your local database by default. To target the cloud project, add `--remote`, for example `pnpm supabase db push --remote --dry-run`. Only the team lead does this.

## Checks

```
pnpm lint
pnpm typecheck
pnpm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for branches, commits, pull requests and the code layout.
