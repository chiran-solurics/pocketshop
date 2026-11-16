# PocketShop landing page

The marketing website for PocketShop (CW1 B8). Built with Astro and Tailwind CSS: plain HTML and CSS at the end, with a little JavaScript for the menu, the language preview and the early access form.

## Run it

```
pnpm install
pnpm landing          # http://localhost:4321
pnpm --filter landing build
pnpm --filter landing test   # checks dist/ for broken links, alt text and SEO tags
```

Copy `.env.example` to `.env` to connect the early access form. Without it the page still works, and the form says sign-up is not connected yet.

## Where things are

| What | File |
|---|---|
| Contact email, phone, WhatsApp, social links | `src/data/site.ts` (empty values are hidden, so there are no dead links) |
| Team names and roles | `src/data/site.ts` |
| Sections, in page order | `src/pages/index.astro` and `src/components/` |
| Colours, fonts, buttons, badges | `src/styles/global.css` |
| Prototype screenshots | `src/assets/screens/` (PNG, 720x1600). Replace a file with the same name and Astro makes the small AVIF and WebP copies |
| Title, description, social preview tags | `src/layouts/Base.astro` |
| Favicon and social preview image | `public/` |
| Privacy notice | `src/pages/privacy.astro` |
| Early access form | `src/components/EarlyAccess.astro` and `src/scripts/waitlist.ts` |
| Waitlist table | `supabase/migrations/20261114090000_waitlist.sql` and `supabase/tests/database/02_waitlist.test.sql` |

## Early access form

Sign-ups go into `public.waitlist` in Supabase. Visitors can only add a row. Nobody can read the list with the website key, so names and phone numbers stay private. The team reads it in the Supabase dashboard: **Table Editor > waitlist**. The row count is the number to show at the viva.

To turn it on for the cloud project:

1. Apply the migration: `pnpm supabase db push` (asks for the database password).
2. In the Supabase dashboard, open **Project Settings > API Keys** and copy the **publishable** key.
3. Put it in `PUBLIC_SUPABASE_ANON_KEY` in the host's environment variables (below).

## Hosting on Cloudflare (pocketshop.lk with HTTPS)

CW1 needs our own .com or .lk over HTTPS. A free subdomain caps the mark.

1. **Domain.** `pocketshop.lk` was bought on 16 Nov 2026 from the LK Domain Registry (register.domains.lk, Economy, 1 year). It was added to Cloudflare (Free plan), and its nameservers at the registry point to the two Cloudflare nameservers the dashboard shows for the zone.
2. **Create the site.** **Workers & Pages > Create > Pages > Connect to Git**, then pick `chiran-solurics/pocketshop`.
   - Production branch: `develop` for now (switch to `main` after the first release)
   - Framework preset: Astro
   - Root directory: leave empty (the repo root, so pnpm sees the workspace)
   - Build command: `pnpm --filter landing build`
   - Build output directory: `apps/landing/dist`
   - Environment variables: `NODE_VERSION` = `24`, `SITE_URL` = `https://pocketshop.lk`, `PUBLIC_SUPABASE_URL` = `https://lbrfgsxbupvaqkbqwtoe.supabase.co`, `PUBLIC_SUPABASE_ANON_KEY` = the publishable key
3. **Connect the domain.** In the new Pages project: **Custom domains > Set up a domain**, enter the domain and also `www.` Because the domain is on Cloudflare, DNS and the HTTPS certificate are set up for you.
4. **Turn on visitor stats.** In the Pages project: **Metrics > Web Analytics > Enable**. It needs no cookies, so the privacy notice stays true.
5. Open the site on a phone, send a test sign-up and check it appears in Supabase. Then delete the test row.

Every push to `develop` rebuilds the site. Pull requests get their own preview link.

## Checks done before submission

- Playwright at 1440, 768, 390 and 360 px: no sideways scrolling and every image loads
- axe-core (WCAG 2.2 AA and best practice): 0 issues on every page at all three widths
- Keyboard only: skip link, menu, language buttons and the whole form can be used, and focus is always visible
- Lighthouse: performance, accessibility, best practices and SEO
- `pnpm --filter landing test`: no broken links, alt text on every image, title, description, favicon and social image on every page
