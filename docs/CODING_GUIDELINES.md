# PocketShop - Coding Guidelines (for Developers and Coding Agents) chitan

**How to use this file:** paste this whole document into your coding agent together with
your feature request, every time. These rules keep the app consistent while five people
build features in parallel. If a rule below conflicts with something the agent "would
normally do", this file wins. If this file and the repository disagree, the repository
wins: tell the team lead in #dev-help so this file gets fixed.

Sources for every rule here: `CONTRIBUTING.md`, `README.md`, `.github/pull_request_template.md`,
`.github/CODEOWNERS`, the code on `develop`, the Developer Setup Guide v1.3 with the Supabase
Update v1.0, and the Architecture document v1.0 (decisions AD-1 to AD-11).

---

## 1. What PocketShop is (context for the agent)

A shop management app for small Sri Lankan retail shops: counter sales that **work
offline**, a product catalogue, stock tracking, a digital naya (credit) book, supplier
records and owner reports, in **English, Sinhala and Tamil**. Two roles: **Owner** and
**Assistant**. Every piece of data belongs to one **shop**. Supabase is the only backend;
there is no separate server (AD-1).

---

## 2. Stack - do not deviate

Approved (all already in `apps/mobile/package.json`):

| Layer                | Use                                                                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| App                  | Expo SDK 58, Expo Router (typed routes), React Native, React Native Web (same app, no second web project)                  |
| Language             | TypeScript, `strict` and `noUncheckedIndexedAccess`                                                                        |
| Styling              | NativeWind v4 (`className`) with the tokens in `tailwind.config.js`                                                        |
| State                | Zustand, one store per feature (AD-9)                                                                                      |
| Forms and validation | React Hook Form + Zod                                                                                                      |
| Lists                | `@shopify/flash-list`                                                                                                      |
| Backend              | `@supabase/supabase-js` through `shared/lib/supabase.ts`                                                                   |
| Offline              | `expo-sqlite` (through `shared/lib/db.ts`), `@react-native-community/netinfo`, `expo-crypto` (through `shared/lib/ids.ts`) |
| Languages            | i18next + react-i18next + expo-localization, through `shared/i18n`                                                         |
| Tests                | Jest (`jest-expo`) + React Native Testing Library; pgTAP for the database                                                  |
| Package manager      | pnpm 10 only (Node 24, see `.nvmrc`)                                                                                       |

**Never** introduce: TanStack Query or Redux (AD-9), a second Expo app or a separate web
project, `StyleSheet.create` or inline `style={{...}}` objects in place of NativeWind,
a custom backend server, PowerSync or another sync library, `npm install` or `yarn`
(they create a second lockfile), or **any new dependency without agreeing it with the
team first** (say so in Discord or in the PR description). Packages for later features
(camera, notifications, PDFs, CSV import) are added by the ticket that needs them.

---

## 3. Folder structure - non-negotiable

```
apps/mobile/
├── app/                 routes only (Expo Router) - each file imports and renders ONE screen
├── features/<name>/     auth, sales, products, stock, naya, credit-risk, suppliers,
│   │                    reports, wishlist, sync
│   ├── screens/         the screen UI
│   ├── components/      pieces used only inside this feature
│   ├── store/           Zustand: the feature's data + loading + error
│   ├── api/             the ONLY place that talks to Supabase or the local database
│   ├── model/           types + Zod schemas + pure functions (no I/O, no UI)
│   └── index.ts         the ONLY file other code may import from
└── shared/
    ├── ui/              Screen, Text, Button, Card, Badge, LoadingState, EmptyState, ErrorState
    ├── lib/             supabase.ts, db.ts, ids.ts, formatters.ts
    ├── config/          constants.ts (APP_NAME, CURRENCY, SYNC_INTERVAL_MS, SUPPORTED_LANGUAGES)
    ├── types/           database.ts (generated), result.ts (Result, ok, fail)
    └── i18n/            index.ts + locales/en.json, si.json, ta.json
```

**Rules:**

- A screen always flows **route -> screen -> store -> api -> Supabase or the local database**.
- `features/products` is the **reference slice**. Copy its shape for every new feature
  and screen. Do not invent a different shape.
- **Only `api/` files** import `shared/lib/supabase.ts` or `shared/lib/db.ts`. Screens,
  components and stores never import either.
- A store calls its own feature's `api/` only.
- Other code imports a feature **only through its `index.ts`**
  (`import { useAuthStore } from '@/features/auth'`). Never reach into another feature's
  `api/`, `store/`, `model/` or `components/`. Inside a feature, use relative imports
  (`../store/productStore`). There is no lint rule for this yet, so the reviewer checks it.
- Route files in `app/` only import a screen and render it. No `useState`, no
  `useEffect`, no data fetching, no business logic. Layout files (`_layout.tsx`) may set
  up navigation and start the sync engine, as the existing ones do.
- Use the `@/` path alias for anything outside the current feature.

---

## 4. Adding a feature or screen - the checklist

1. **`model/<name>.ts`** - a Zod schema per shape (`ProductSchema`, `NewProductSchema`),
   types inferred with `z.infer`, and pure helpers (`isLowStock`). Field names come from
   the **PRD** and must match the database columns (snake_case, for example
   `selling_price`, `low_stock_level`). Only validate what the PRD requires; do not invent
   rules.
2. **`api/<name>Api.ts`** - one function per database operation. Every function:
   - takes `shopId` and filters by it: `.eq('shop_id', shopId)`;
   - selects named columns, not `*`;
   - parses the reply with the model's Zod schema;
   - returns `Promise<Result<T>>` using `ok(...)` / `fail(...)` from `@/shared/types`;
   - wraps its body in `try/catch` and returns `fail(error)`, so it **never throws**.
3. **`store/<name>Store.ts`** - a Zustand store holding the feature's data plus `loading`
   and `error`. It calls `api/` only and checks `result.error !== null`. It does not wrap
   api calls in `try/catch` (they never throw). Known error cases are exported as
   constants (for example `NOT_SIGNED_IN`) that the screen turns into translated text.
   UI-only state (search text, open sheets) stays in the screen with `useState`.
4. **`screens/<Name>Screen.tsx`** - built from `shared/ui` (`Screen`, `Text`, `Button`,
   `Card`, `Badge`, `LoadingState`, `EmptyState`, `ErrorState`). Gets the shop from
   `useAuthStore((s) => s.shopId)`. Handles **loading, empty and error** states, not
   just the happy path. Long lists use `FlashList`.
5. **Text** - every string the user sees goes in `shared/i18n/locales/en.json`, `si.json`
   **and** `ta.json` under the feature's key, used with `const { t } = useTranslation()`
   imported from `@/shared/i18n`.
6. **`index.ts`** - export only screens, the store hook, and public types or helpers
   other features genuinely need. Keep `api/` and `components/` private.
7. **Route** - a thin file in `app/` that imports the screen from the feature's
   `index.ts` and renders it.
8. **Tests** - see section 8.

Placeholder screens use the existing `comingSoon` text key (`t('comingSoon')`), like
`CounterSaleScreen` does today. Do not write new placeholder wording.

---

## 5. Shop scoping, roles and security

- **Every query filters by `shop_id`**, and row-level security enforces the same rule in
  the database (AD-2). Do both; never rely on only one.
- The current shop comes from `useAuthStore`. If `shopId` is `null`, the store sets the
  `NOT_SIGNED_IN` error and does not call the api (see `productStore.ts`).
- **Owner-only data** (cost prices, batches, stock movements, profit, full risk profiles,
  suppliers, expenses) lives in separate owner-only tables (AD-3) and is **never stored
  on the phone** (AD-11). Fetch it live, keep it in memory, never write it to SQLite.
- Never log tokens, keys, PINs, customer phone numbers, naya balances or outbox payloads.
  `console.log` is not allowed (ESLint warns, review rejects it); `console.warn` and
  `console.error` are allowed but must not contain personal data.
- Only the **publishable (anon) key** goes in `EXPO_PUBLIC_` variables. The service role
  key and the database password never appear in the app, in Git, in screenshots or in chat.
  `.env.local` stays in `.gitignore`.

---

## 6. Offline sales - the one path

Sales must work with no connection (AD-5 to AD-8). This is not optional.

- **Sales, quick credit, credit payments and inline new customers go through the sync
  outbox**: `enqueue(shopId, kind, payload, id)` from `@/features/sync`. Never send them
  straight to Supabase, and never write a second "online sale" path.
- Each such record gets its id on the phone from `newId()` (`shared/lib/ids.ts`). A retry
  keeps the same id, so it can never be saved twice.
- On the server, a sale is saved **only** by the `complete_sale` PostgreSQL function, in
  one transaction (FR-7, AD-4). Quick credit and payments use `record_quick_credit` and
  `record_credit_payment`. The app never inserts into `sales`, `sale_lines`,
  `sale_payments`, `stock_levels` or `credit_entries` directly.
- Bill numbers are **per device**: a device code plus a sequence, for example `B-00042`
  (AD-7). Do not build a shop-wide counter.
- Stock may go negative, and sync conflicts become **flags for the Owner** (`sale_flags`),
  never a rejected sale (AD-8).
- Owner work that is online-only (voids, stock counts, deliveries, reports, settings)
  shows a clear "needs a connection" state with a retry, never a silent failure.
- Local SQLite changes are **new numbered migrations appended** to the list in
  `shared/lib/db.ts`. Never edit one that has shipped.
- The **web build is online-only**: there is no local database on web
  (`isLocalDbSupported`). Sales are made on phones.
- Connection and sync state come only from `useSyncStore`; show it with `SyncBadge`.

These functions and tables arrive with their own tickets (`complete_sale` does not exist
yet). If your ticket needs one that is not there, **stop and ask** instead of writing a
workaround with direct inserts.

---

## 7. Database and migrations

- Every change is a **new file** from `pnpm supabase migration new <name>` (timestamped,
  for example `20261114090000_waitlist.sql`). **Never edit a migration that is already
  in `develop`.**
- **Every table enables RLS in the same migration that creates it**, and gets a pgTAP
  test in `supabase/tests/database/`. `00_rls_enabled.test.sql` fails if any table has
  RLS off. Never switch RLS off, not even "just to test"; if a query returns nothing,
  fix the policy.
- Follow the header of the first migration:
  - every table except `risk_model_versions` has `shop_id`, with an index and a foreign
    key to `shops`;
  - policies use `(select auth.uid())`, not `auth.uid()`;
  - policies call `app.is_member(shop_id)` or `app.is_owner(shop_id)`;
  - tables written only through functions get **no** insert, update or delete policy.
- Functions are `security definer` with `set search_path = ''`, check the caller's
  membership and role first, and `revoke ... from public` before granting to
  `authenticated`. Errors use the fixed codes from the architecture (PS401, PS409, PS422).
- Conventions (Architecture 4.1): table names plural (`shops`, `shop_members`); primary
  key a bare `id uuid primary key default gen_random_uuid()` (records made offline get
  their id from the phone); foreign keys `<singular>_id`; money `numeric(12,2)`,
  quantities `numeric(12,3)`, never floating point; times `timestamptz`, with "today"
  worked out in Asia/Colombo; `created_at` on every table; cached tables have
  `updated_at` (trigger) and are archived with `archived_at`, never hard-deleted.
- Fixed sets of values use `text` with a `check (... in (...))` constraint, as
  `shop_members.role` and `status` do.
- Totals (`stock_levels.qty`, `credit_customers.balance`) are changed only by the
  functions that write movements and entries. The app never writes them.
- After a migration run **`pnpm db:types`** and commit
  `apps/mobile/shared/types/database.ts` in the same PR. Never edit that file by hand;
  the Database check in CI fails if it is out of date.
- Run `pnpm db:reset` and `pnpm db:test` before opening a PR that touches `supabase/`.
- `supabase/seed.sql` is local test data only. Never put real shop or customer data in it.
- **Never touch the cloud database.** No `--remote`, no `supabase link`, no `db push`,
  no edits in the cloud Studio. Migrations reach the cloud through a reviewed PR, and the
  team lead applies them after it merges.
- Do not add constraints the PRD does not ask for without asking first.

---

## 8. Testing

- Jest with the `jest-expo` preset, and React Native Testing Library for components.
  Test files sit next to the code: `model/product.test.ts`, `shared/lib/formatters.test.ts`.
- Always test `model/` logic (Zod rules, helpers like `isLowStock`), totals, stock and
  naya balance calculations, and any outbox or sync logic.
- For screen or store tests, mock the feature's `api/` module
  (`jest.mock('../api/productApi')`) rather than the Supabase client, and reset the store
  in `beforeEach` (`useProductStore.setState({ ... })`), because Zustand stores are
  module-level and leak state between tests.
- Database changes get pgTAP tests: shop A sees none of shop B's rows, an Assistant sees
  no owner tables, direct inserts into function-only tables are refused, a removed
  Assistant sees nothing (Architecture 5.6). Copy `01_shops_members.test.sql`.
- If you changed sales, naya or sync: do the **airplane-mode test**. Turn on airplane
  mode, make 2 sales, close and reopen the app, turn airplane mode off, and check both
  sales reach Supabase once each and the badge turns green.

---

## 9. Code style

- **No em dashes anywhere**: code, comments, docs, UI text, commit messages. Use a
  hyphen or rewrite the sentence.
- No `any`. Use a real type, or `unknown` and narrow it.
- Database types come from `shared/types/database.ts`; never hand-write a table type.
- One component per file; the file name matches the component (`ProductRow.tsx`).
  Named exports (`export function ProductRow`); route files use `export default`.
- Comments only when the **why** is not obvious (a constraint, a workaround, an
  invariant). Do not narrate what the code says.
- No `console.log`, no commented-out code, no unused files.
- **NativeWind:** never build a class name from a runtime value
  (`` `bg-${color}-100` ``). NativeWind cannot see it. Use a literal lookup table keyed
  by variant, like `variantClass` in `shared/ui/Badge.tsx` and `Text.tsx`.
- Money is shown with `formatLKR`, quantities with `formatQty` (`shared/lib/formatters.ts`).
  Never format rupees by hand.
- Use `void` for promises you deliberately do not await in effects and handlers
  (`void fetchProducts(shopId)`), as the existing code does.
- Do not commit `.DS_Store`, `.env.local`, `package-lock.json`, `yarn.lock`, or the
  generated `ios/` and `android/` folders. They are in `.gitignore`; if `git status`
  shows them, stop and ask.
- Do not commit stray changes from `expo install --fix` or a tool you ran by accident.
  Undo them with `git restore <file>`.

---

## 10. Look and feel

Design tokens live in `apps/mobile/tailwind.config.js`. Use the named token in
`className`, never a raw hex value:

| Token          | Hex       | Use                                   |
| -------------- | --------- | ------------------------------------- |
| `brand`        | `#0F4C45` | primary buttons, active states, links |
| `accent`       | `#F2A541` | highlights                            |
| `surface`      | `#FFFFFF` | cards                                 |
| `canvas`       | `#F5F7F6` | screen background (set by `Screen`)   |
| `ink`          | `#1B2420` | headings and body text                |
| `muted`        | `#6B7A75` | captions, secondary text              |
| `danger`       | `#C0392B` | errors                                |
| `rounded-card` | 12px      | cards and buttons                     |

- **Typography:** use `Text` variants only: `heading`, `subheading`, `body`, `caption`.
  If none fits, add a variant to `shared/ui/Text.tsx` in its own PR; do not set ad-hoc
  sizes in a screen.
- **Badges:** `Badge` variants `green`, `amber`, `red`, `grey`. Credit-risk bands use
  Reliable green, Watch amber, High risk red, New grey.
- **Spacing:** Tailwind's default scale (`gap-2`, `p-4`, `mb-2`). No arbitrary values
  like `gap-[13px]` unless a design needs that exact size.
- **Screens** always start with `Screen` (safe area + background + side padding), never
  a bare `View`.
- **Touch targets:** tappable elements are at least 48 high, like `Button`
  (`min-h-12`). Give a small icon-only control `hitSlop` and an `accessibilityLabel`.
  Tappable elements set `accessibilityRole`, as `Button` does.
- **States:** use `LoadingState`, `EmptyState` and `ErrorState` with translated, human
  messages ("No products yet. Add your first product to start selling."), never a bare
  spinner or a raw error message.
- **Motion:** use Expo Router's and React Native's built-in transitions. No hand-made
  animations unless a ticket asks for one.
- **Designs** (the Figma file and wireframes) are for layout and look only. Fields and
  rules come from the PRD. If a design shows a field the PRD does not have, leave it out
  and ask.

---

## 11. Branches, commits and pull requests

- Branch from the latest `develop`: **`type/PS-n-short-description`**, lower case,
  hyphens. Type is `feature`, `fix` or `chore`. Example:
  `feature/PS-12-counter-sale-screen`.
- Commit with **Conventional Commits** and the ticket key at the end:
  `feat(sales): add counter sale screen (PS-12)`. Types: `feat`, `fix`, `refactor`,
  `test`, `chore`, `docs`. The scope is the feature folder name.
- Keep your branch up to date by **merging** `develop` in (`git merge origin/develop` or
  **Update branch** on the PR). **Never rebase, never force-push.** Run `pnpm install`
  after every merge.
- Open the PR into **`develop`** (never `main`), fill in the template, and post the link
  in #code-review.
- **Every PR needs the team lead's approval** (CODEOWNERS). A push after approval needs a
  new approval. After approval and green CI, the author merges with a normal merge commit.

---

## 12. Before opening a PR

From the repository root, all three must pass with zero errors (CI runs the same):

```bash
pnpm lint
pnpm typecheck
pnpm test
```

If you touched `supabase/`, also: `pnpm db:reset`, `pnpm db:test`, `pnpm db:types`.

Then self-check:

- [ ] Route file in `app/` only imports and renders a screen
- [ ] No feature imports another feature's internals (only its `index.ts`)
- [ ] Only `api/` files import `shared/lib/supabase.ts` or `shared/lib/db.ts`
- [ ] Every `api/` query filters by `shop_id` and returns `{ data, error }` without throwing
- [ ] Sales, quick credit and credit payments go through the outbox with a `newId()` id
- [ ] Store calls `api/` only, handles loading and error, has no try/catch around api calls
- [ ] Screen uses `Screen` and `shared/ui`, handles loading, empty and error states
- [ ] Every new string is in `en.json`, `si.json` **and** `ta.json`
- [ ] No owner-only data written to SQLite
- [ ] Model field names and validation match the PRD
- [ ] Database changes are new migration files with RLS and a pgTAP test, and `database.ts` was regenerated
- [ ] Tests added for non-trivial logic
- [ ] No `console.log`, no commented-out code, no em dashes, no unapproved library
- [ ] Only token colours and `Text` variants; tappable elements at least 48 high
- [ ] No `.DS_Store`, env files, lockfiles from npm/yarn or stray tool changes in the diff
- [ ] Airplane-mode test done if sales, naya or sync changed
- [ ] Develop Build run on the branch if a package with native code was added

---

## 13. When in doubt

If a request conflicts with anything above, needs a table, function or package that does
not exist yet, or asks for something this file does not cover, **stop and ask** in
#dev-help rather than guessing. Do not quietly bend the pattern to get something working
faster.
