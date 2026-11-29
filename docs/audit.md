# Audit of the original site (legacy/index.html) — and what was done

The original page is well made in several ways that were kept: skip link, visible focus rings, reduced-motion support, 44 px touch targets, safe-area insets, number formatting, keyboard navigation in the menu list, XSS-safe rendering, a honeypot on the review form, and theme handling.

Line numbers refer to `legacy/index.html`.

## Must fix before launch

| # | Finding | Status |
|---|---|---|
| 1 | L265 footer: "Concept website for a fictional business. Prices, photos and reviews are placeholders." | Removed |
| 2 | L354–366: 12 invented reviews would have been published as real guest reviews | Removed; not in the seed data (a test guards this) |
| 3 | L373–375, L396: reviews were saved only in the visitor's own browser, yet the page said "Your review is posted" | Reviews go to the server and wait for the owner's approval; the message says so |
| 4 | L399, L402: one-review and rate limits ran only in the browser | Enforced on the server: 1 per minute, 3 per day per visitor, honeypot, minimum fill time |

## SEO

| # | Finding | Status |
|---|---|---|
| 5 | Menu, address, hours, phone and hero photos were empty in the HTML until JavaScript ran, so crawlers that don't run JS saw an empty page | Everything is server-rendered |
| 6 | L324: structured data injected by JS, address as one string, no url, image, geo, hours spec or menu | Full `Bakery` data on the server: address, hours (including closed days), menu with prices, images, map |
| 7 | L6–9: no canonical, share image, `og:url`, `og:locale` or Twitter card | All added; shared links show a photo |
| 8 | L2: English only | Georgian at `/`, English at `/en`, hreflang links between them |
| 9 | L10: favicon as a data URI | Real `favicon.ico`, `icon.svg`, `apple-icon.png`, web manifest |
| 10 | L277–285: photos embedded as base64, so not indexable, not cacheable, not resizable | Cloudinary files with responsive sizes and WebP/AVIF |
| 11 | L214/L218: no location or keywords in the main headings | "Café · Kutaisi" in the h1, plus a descriptive sentence under the menu heading |
| 12 | No robots.txt, sitemap or 404 page | Added (robots, sitemap with both languages, bilingual 404) |

## Performance

| # | Finding | Status |
|---|---|---|
| 13 | 574 KB HTML, ~490 KB of it base64 photos | About 26 KB compressed HTML; photos load separately in the right size |
| 14 | L343–345: hero photos created by JS, so discovered late | Real `<img>` in the HTML; the largest is high priority |
| 15 | L11–12: Google Fonts stylesheet blocked rendering | Fonts self-hosted and preloaded by Next.js, including Georgian fonts |
| 16 | L254/L321: Google Maps iframe loads heavy third-party code | Shown directly at the owner's request, with `loading="lazy"` so it only loads as the visitor scrolls near it |
| 17 | L419: every scroll event restyled the whole page; L418 pointer events not throttled | Batched into animation frames, applied only to the decorative marks |
| 18 | L225: image size attributes didn't match the 900×600 photos, and portrait crops left little detail | Correct sizes; better originals are on the launch checklist |

## Accessibility & UX

| # | Finding | Status |
|---|---|---|
| 19 | Phone and directions links had no `href` until JS ran | Real links in the HTML |
| 20 | L235: the whole review list was a live region, so screen readers read every review on each page change | Only "Page x of y" is announced |
| 21 | L241: star inputs in reverse order, so arrow keys moved opposite to the screen | Order 1→5 with a fieldset and legend; highlighting done with CSS `:has()` |
| 22 | L239: name field had `autocomplete="off"` | `autocomplete="name"` |
| 23 | L267: the mobile bottom bar could cover focused fields | Scroll padding added |
| 24 | L13 + L167: if the script failed, every section stayed invisible | Failsafe shows everything after 4 seconds |
| 25 | L26/L48: text selection blocked in the header and hero | Removed |
| — | The price seal's text ring spins without stopping (motion longer than 5 s next to content, WCAG 2.2.2) | Kept spinning at the owner's request; it stops for visitors who turn on "reduce motion" |
| — | New finding: on narrow phones, the Georgian "Call" button didn't fit in the header | Tighter phone header; below 380 px the header shows only the logo (tested at 360–412 px) |

## Code

| # | Finding | Status |
|---|---|---|
| 26 | Unused styles (`.craft`, `.mk`, `.vmark`, `.fine`) and a `.bar.on` toggle with no CSS | `.craft`/`.mk` power the new "Our story" section, `.vmark` decorates "Come by", and the rest were removed |
| 27 | L330: "pairs with" matched by product name, so it broke on renames | Stored as a product ID |
| 28 | L271/L307–309: hours couldn't express closed days or the next opening after one | Closed days, late-night hours and "opens on Monday at 08:30" handled (unit-tested) |
| 29 | One-letter names and very long lines | Typed React components and modules |
