# Mirabelle — bakery & café website, Kutaisi

Next.js 16 site with a bilingual admin page for the owner.

- **Site:** English at `/` (default), Georgian at `/ka`, with a GEO | ENG switch in the header. The pages are pre-rendered and served from Vercel's cache.
- **Admin:** `/admin`. The owner edits products, reviews, opening hours and contact details. Every save is live within seconds. It is one page with four tabs (`/admin`, `/admin?tab=reviews`, `?tab=info`, `?tab=admins`): everything loads once, and switching tabs happens in the browser without reloading.
- **Data:** Firestore, read and written only by the server (Firebase Admin SDK). Browser access is blocked by `firestore.rules`.
- **Photos:** Cloudinary. The admin page uploads straight to Cloudinary with a signature from the server. The site gets resized WebP/AVIF through `next/image`.
- **Login:** Firebase Authentication (email + password), then a 5-day httpOnly session cookie. Only accounts on the allowlist (`admins/{uid}`) get in.

The original one-file site is kept in `legacy/` for reference. The audit of it is in [docs/audit.md](docs/audit.md), and the launch steps are in [docs/launch-checklist.md](docs/launch-checklist.md).

## Quick start (no accounts needed)

```bash
npm install
DATA_SOURCE=seed npm run dev      # http://localhost:3000 and /ka, using src/data/seed.json
```

In demo mode the admin page shows "Setup needed", and posting a review answers "can't be sent right now".

## Accounts (about 20 minutes, once)

1. **Firebase:** go to [console.firebase.google.com](https://console.firebase.google.com) and create a project. The free Spark plan is enough and needs no card.
   - **Firestore Database:** Create database → production mode → location `europe-west3` (Frankfurt). Under **Rules**, paste the contents of `firestore.rules` and publish.
   - **Authentication:** Get started → Sign-in method → enable **Email/Password**. Under **Settings → Authorized domains**, add your Vercel domain (and later the real domain).
   - **Project settings → General → Your apps:** add a **Web app** and copy `apiKey`, `authDomain` and `projectId` into the `NEXT_PUBLIC_FIREBASE_*` variables.
   - **Project settings → Service accounts → Generate new private key:** put the whole JSON on one line in `FIREBASE_SERVICE_ACCOUNT`. Never commit it.
2. **Cloudinary:** sign up at [cloudinary.com](https://cloudinary.com) (free plan). Under **Settings → API Keys**, copy the cloud name, API key and API secret.
3. **Vercel:** Add New → Project → import `DaV11Taa/mirabelle` (Next.js is detected).
   - Add every variable from `.env.example` for **Production** and **Preview**. The pages are built from Firestore, so the variables are needed at build time.
   - Exception: give `FIREBASE_SERVICE_ACCOUNT` to **Production only**, and set `DATA_SOURCE=seed` for **Preview only**. Branch previews then show demo data and can never change the live menu or reviews.
   - Nothing else to set. `vercel.json` runs the server functions in **Frankfurt (fra1)**, next to Firestore. `package.json` pins **Node 24**: Firebase's sign-in library fails to load on Node 26, which Vercel picks for new projects.

Then, locally:

```bash
cp .env.example .env.local        # fill in, or: npx vercel link && npx vercel env pull .env.local
npm run seed                      # copies the menu, photos and business info into Firebase + Cloudinary
npm run add-admin -- you@example.com     # the first admin; add everyone else from the admin page
```

`add-admin` creates the account if needed and prints a **link to choose a password**. Send it to the person yourself; it expires after about an hour. After that, signed-in admins add and remove admins in the **Admins** tab, which shows the same kind of link to copy and send (e.g. on WhatsApp). This doesn't depend on Firebase's emails arriving. "Forgot password?" on the login page still works for existing accounts. Remove someone with `--remove` or from the Admins tab.

## Environment variables

| Variable | Where it's used |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Server only. Service-account JSON (or base64 of it). |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID` | Browser, admin sign-in only. These are public by design. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Image URLs. |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server only: upload signatures and deleting replaced photos. |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, sitemap, share images. Empty until the domain exists (Vercel's address is used). |
| `ALLOW_INDEXING` | `true` only at launch. Until then every page says `noindex`. |
| `IP_HASH_SALT` | A random string. Visitor IPs are stored only as salted hashes for the review rate limit. |
| `REVALIDATE_PEERS` | Optional. Other servers to refresh after an admin save, comma-separated. In `.env.local`: `https://mirabelle-murex.vercel.app` (or the real domain), so saves made on your laptop show on the live site at once. Leave empty on Vercel. |
| `REVALIDATE_SECRET` | Optional. Shared secret for those refresh calls, the same on every server. If empty, one is derived from `FIREBASE_SERVICE_ACCOUNT`. |
| `DATA_SOURCE=seed` | Local demo mode, no Firebase. |

## Scripts

| | |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Unit and component tests (Vitest), about 280, in a few seconds. See **Tests** below. |
| `npm run test:e2e` | Browser tests (Playwright, desktop + phone). Builds and serves demo mode on port 3123. First run once: `npx playwright install chromium`. |
| `npm run test:all` | Everything that needs no accounts: lint, typecheck, `npm test`, `npm run test:e2e`. Run before every deploy. |
| `npm run test:live` | The full admin flow against the **real** Firebase and Cloudinary data (needs `.env.local`). It changes live data while it runs and restores it at the end. Run it against a local production build (`npm run build && npm start -- -p 3123`) or the live site (`BASE=https://… npm run test:live`). |
| `npm run lint` / `typecheck` | ESLint, TypeScript |
| `npm run seed [-- --force]` | One-time data import (skips existing documents unless `--force`) |
| `npm run add-admin -- email [--remove]` | Admin allowlist |

## Tests

| Folder | What it covers |
|---|---|
| `tests/unit/` | Formatting, opening hours, translations (every Georgian text has an English twin with the same `{placeholders}`), page data, structured data, URLs, slugs, validation. With an in-memory Firestore (`tests/helpers/fake-firestore.ts`): **every admin Server Action refuses visitors who are not signed in** (new actions are picked up automatically), product/category/review/settings/admin rules, review spam traps and rate limits, sessions, and the sign-in endpoint (origin check, stale sign-ins, allowlist, cookie flags). `config.test.ts` guards redirects, security headers, Firestore rules, Node/jose pins, and that no secret or server module can reach the browser. |
| `tests/components/` | React components in a simulated browser: the reviews list (star filter, sorting, pages), the review form, and the admin tabs (switching, Back button, unsaved typing kept). |
| `tests/e2e/` | Real browser, desktop and phone: page content, menu, languages, SEO tags, sitemap/robots, security headers, redirects, an automated WCAG 2.2 accessibility scan (light and dark), keyboard use, reduced motion, tap-target sizes, no sideways overflow at 19 screen widths, scaling on large monitors, hidden scrollbars, theme switch. |
| `tests/live/` | The real admin flow (see `npm run test:live`). |

## How it works

- **Caching.** `src/lib/server/data.ts` loads everything the public page needs inside `'use cache'` with `cacheTag('site')`. Every admin Server Action ends with `updateTag('site')`, so the next visit gets fresh HTML. Firestore is read only when the page is rebuilt, never per visitor.
- **Several servers, one database.** `updateTag` only clears the cache of the server that made the change. If you edit through the admin on your laptop (`npm run dev`), the live site would keep its old copy. So after each save the server also POSTs to `/api/revalidate` on every address in `REVALIDATE_PEERS` (`src/lib/server/peers.ts`), protected by a shared secret. The reverse direction needs nothing: the dev server caches the public data for only a few seconds. A 15-minute background refresh is the safety net if a call is ever missed. Tip: a separate Firebase project for local development would keep test edits off the live site entirely.
- **Reviews.** Visitors post through the `submitReview` Server Action (`src/lib/server/actions/public.ts`). It runs these checks before saving:
  - the same validation as the form
  - a honeypot field
  - a 3-second minimum fill time
  - at most 1 review per minute and 3 per day per IP (stored only as a salted hash)

  Reviews are saved as **pending**, and the owner publishes them in the admin page. If spam ever gets through, add Cloudflare Turnstile to that action.
- **Admin security.** Each admin page and each Server Action runs `requireAdmin()`. It checks the session cookie, including revocation, and the allowlist. The session endpoint checks the request's Origin and requires a sign-in from the last 5 minutes. Firestore denies all browser access.
- **Languages.** UI text is in `src/lib/i18n/site.ts` (site) and `src/lib/i18n/admin.ts` (admin). Content fields are `{ ka, en }`; English falls back to Georgian when it's empty. **All Georgian text is a draft and should be proofread by a native speaker.**
- **Formatting.** Prices and dates are formatted by hand (`src/lib/format.ts`), not with Intl's Georgian locale. Some browsers ship without Georgian locale data, and the server and browser would then disagree.
- **Images.** `next/image` with a custom loader (`src/lib/image-loader.ts`), so Cloudinary does the resizing and Vercel's image quota isn't used. The admin shrinks phone photos to ≤ 2400 px before uploading.

## Project layout

```
src/app/(site)/[lang]/    public page (layout, page, 404) + site.css
src/app/(admin)/admin/    admin: one page with client-side tabs (products, reviews, business info, admins) + login
src/app/api/auth/session/ session cookie in/out
src/app/{sitemap,robots,manifest}.ts, global-not-found.tsx, icons
src/components/site/      Header, Hero, Menu, Reviews, ReviewForm, Visit, Footer, …
src/components/admin/     AdminShell + AdminTabs, ProductsManager, ProductEditor, PhotoField, CategoryManager, ReviewsManager, InfoForm, AdminsManager, ui
src/lib/                  schema (zod), i18n, hours, format, view, jsonld, images, slug
src/lib/server/           firebase, data (cached), records, session, ratelimit, cloudinary, actions/
src/data/seed.json        original menu + business info (no reviews)
scripts/                  seed.ts, add-admin.ts
tests/unit, tests/e2e
```

## Optional extras

- **Clean up the rate-limit records automatically:** Firestore → TTL policies → collection `ratelimits`, field `expireAt`.
- **Enforce the security headers:** `next.config.ts` sends `Content-Security-Policy-Report-Only`. After a week with no console reports, rename the header to `Content-Security-Policy`.
