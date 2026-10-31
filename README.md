# PocketShop

Sales and stock module for small Sri Lankan retail shops: counter sales that work offline, a product catalogue, stock tracking, a digital naya (credit) book and owner reports, in English, Sinhala and Tamil.

## Quick start

Requires Node 24 (see `.nvmrc`) and pnpm 10.

```
pnpm install
cp apps/mobile/.env.example apps/mobile/.env.local   # then fill in the values
pnpm start
```

Then press `a` for Android, `i` for iOS or `w` for web, or scan the QR code with Expo Go.

## Checks

```
pnpm lint
pnpm typecheck
pnpm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for branches, commits, pull requests and the code layout.
