# Mirabelle — launch checklist

What has to happen before the site goes public, and the work that brings visitors from Google afterwards.

## 1. Before launch: content

- [ ] **Real photos.** The current photos are placeholders, and at 900×600 px they look soft in the round and arched frames on phones. Take photos of the bakery's own products, at least 2000 px wide, landscape or square, in daylight. Upload them in the admin page; it resizes them automatically.
- [ ] **Prices, ingredients and allergens** confirmed by the bakery, product by product. Allergen information has to be correct.
- [ ] **Georgian text proofread** by a native speaker: the site texts, the product texts and the admin page.
- [ ] **English texts** filled in for every product. The admin list marks missing ones with "English missing".
- [ ] **Business info** checked in the admin page: address, phone, opening hours (including closed days), Instagram/Facebook links.
- [ ] **Map coordinates** and the **Google Maps link** added in the admin page (Business info → Links). The admin page explains how to copy both.
- [ ] Optional: an **"Our story"** text. A short paragraph about who bakes, since when and what's special helps both visitors and Google.

## 2. Before launch: technical

- [ ] **Domain.** Buy it (for example a `.ge` address), add it in Vercel (Project → Settings → Domains), and set it as the primary domain so the `vercel.app` address redirects there.
- [ ] Set `NEXT_PUBLIC_SITE_URL` to `https://the-domain` and `ALLOW_INDEXING=true` in Vercel, then redeploy.
- [ ] Add the domain under Firebase → Authentication → Settings → **Authorized domains**.
- [ ] **Vercel plan.** Vercel's free Hobby plan is for personal, non-commercial projects. A business website needs **Pro** (about $20 a month). Switching changes nothing in the code.
- [ ] Turn off **GitHub Pages** for the old `prostogio.github.io/Mirabelle` address (GitHub → repo → Settings → Pages), so Google doesn't find two copies.
- [ ] Add a short **privacy note** to the site (reviews store the name a visitor types; no tracking cookies are used).
- [ ] Test the admin page on the owner's own phone: sign in, mark something sold out, approve a review.

## 3. Right after launch: Google

- [ ] **Google Search Console** ([search.google.com/search-console](https://search.google.com/search-console)): add the domain, verify it via DNS, and submit `https://the-domain/sitemap.xml`.
- [ ] **Bing Webmaster Tools:** import the site from Search Console (one click).
- [ ] Check the page with Google's **Rich Results Test**. It should find a "Bakery" with its menu and opening hours.

## 4. Local search: the biggest lever

Most people find a bakery through Google Maps, not the website. Ranking there comes from the **Google Business Profile**.

- [ ] **Claim and verify** the profile at [business.google.com](https://business.google.com).
- [ ] Use **exactly** the same name, address and phone number as on the website.
- [ ] Primary category **Bakery**; add **Café**, **Coffee shop** and **Cake shop**.
- [ ] Opening hours, including holiday hours (New Year, Christmas on 7 January, Easter).
- [ ] At least 10 real photos (products, counter, interior, entrance) and the website link.
- [ ] **Reviews on Google** are what show stars in search results; reviews on the website don't. Put a QR code at the counter that leads to the Google review page. In the admin page, paste that link under Business info → "Google review link", and a "Review us on Google" link appears on the site.
- [ ] Answer reviews on Google, the bad ones too, politely and quickly.
- [ ] Use the same name, address and phone on **Apple Business Connect** (iPhone maps), **Yandex Business** (Russian-speaking visitors), **TripAdvisor** (tourists), **Facebook/Instagram**, and **Wolt / Glovo** if the bakery delivers.

## 5. Later: content that brings more visitors

- **Cake orders.** People search "ტორტის შეკვეთა ქუთაისი" ("cake order Kutaisi"). A short section or page about custom cakes, with photos and how to order, would catch those searches.
- **FAQ.** Parking, Wi-Fi, takeaway, delivery, cakes to order.
- **A page per product** (for example `/menu/khachapuri`), which helps for searches like "khachapuri Kutaisi". The current setup makes this easy to add.
- **Alerts for new reviews:** a Telegram or email message to the owner when a review is waiting.
