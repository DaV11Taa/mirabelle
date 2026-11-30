import { expect, test } from '@playwright/test'

/* What search engines and link previews see. */

for (const [path, lang, canonical] of [['/', 'en', '/'], ['/ka', 'ka', '/ka']] as const) {
  test(`${path}: title, description, canonical, languages and previews`, async ({ page }) => {
    await page.goto(path)
    const meta = (sel: string) => page.locator(sel).first().getAttribute('content')
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page).toHaveTitle(/Mirabelle/)
    expect(await meta('meta[name="description"]')).toMatch(lang === 'en' ? /Kutaisi.+Every day, 08:30/ : /ქუთაის/)
    expect(new URL((await page.locator('link[rel="canonical"]').getAttribute('href'))!).pathname).toBe(canonical)
    const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => ls.map((l) => [l.getAttribute('hreflang'), new URL(l.getAttribute('href')!).pathname]))
    expect(alternates.sort()).toEqual([['en', '/'], ['ka', '/ka'], ['x-default', '/']])
    expect(await meta('meta[property="og:title"]')).toMatch(/Mirabelle/)
    expect(await meta('meta[property="og:locale"]')).toBe(lang === 'en' ? 'en_US' : 'ka_GE')
    expect(await meta('meta[property="og:image"]')).toMatch(/^https?:\/\//)
    expect(await meta('meta[name="twitter:card"]')).toBe('summary_large_image')
    // Until launch (ALLOW_INDEXING=true) the pages ask not to be indexed.
    expect(await meta('meta[name="robots"]')).toMatch(/noindex/)
  })

  test(`${path}: structured data describes the bakery in the page language`, async ({ page }) => {
    await page.goto(path)
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents()
    expect(blocks).toHaveLength(1)
    const graph = JSON.parse(blocks[0])['@graph']
    expect(graph[0]).toMatchObject({ '@type': 'WebSite', inLanguage: lang })
    expect(graph[1]).toMatchObject({ '@type': 'Bakery', telephone: expect.stringMatching(/^\+?\d+$/), address: { addressCountry: 'GE' } })
    expect(graph[1].hasMenu.hasMenuSection.length).toBeGreaterThan(0)
  })
}

test('one h1, sections with headings, and every image has alt text', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1')).toHaveCount(1)
  for (const id of ['menu', 'reviews', 'visit']) await expect(page.locator(`#${id} h2, section#${id} h2`).first()).toBeVisible()
  const missingAlt = await page.locator('img:not([alt])').count()
  expect(missingAlt).toBe(0)
  // Hero photos sit inside links that carry the product name, so the photos themselves are decorative (alt="").
  const heroLinks = await page.locator('.hero a:has(img)').evaluateAll((as) => as.map((a) => a.getAttribute('aria-label')))
  expect(heroLinks.length).toBeGreaterThan(0)
  for (const name of heroLinks) expect(name).toMatch(/see on the menu/)
  // Menu photos describe the product.
  const menuAlt = await page.locator('.detail .arch img').getAttribute('alt')
  expect(menuAlt?.trim()).toBeTruthy()
})

test('every in-page link has a target and new-tab links are safe', async ({ page }) => {
  await page.goto('/')
  const anchors = await page.locator('a[href^="#"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!).filter((h) => h.length > 1))
  for (const href of new Set(anchors)) expect(await page.locator(href).count(), href).toBeGreaterThan(0)
  const unsafe = await page.locator('a[target="_blank"]:not([rel*="noopener"]):not([rel*="noreferrer"])').count()
  expect(unsafe).toBe(0)
  const phone = await page.locator('a[href^="tel:"]').first().getAttribute('href')
  expect(phone).toMatch(/^tel:\+?\d{7,15}$/)
})

test('all photos load (nothing broken)', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 40))
    }
  })
  await page.waitForLoadState('networkidle')
  const broken = await page.locator('img').evaluateAll((imgs) => imgs.filter((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth === 0).map((i) => (i as HTMLImageElement).src))
  expect(broken).toEqual([])
})

test('robots.txt, sitemap, manifest and icons', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toMatch(/Disallow: \/admin/)
  expect(robots).toMatch(/Disallow: \/api\//)
  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.ok()).toBe(true)
  const xml = await sitemap.text()
  expect(xml).toMatch(/<loc>[^<]+\/<\/loc>/)
  expect(xml).toMatch(/<loc>[^<]+\/ka<\/loc>/)
  expect(xml).toContain('hreflang="ka"')
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.short_name).toBe('Mirabelle')
  for (const icon of ['/icon.svg', '/apple-icon.png', '/favicon.ico']) expect((await request.get(icon)).status(), icon).toBe(200)
})

test('security headers on pages, admin kept out of search', async ({ request }) => {
  const home = await request.get('/')
  const h = home.headers()
  expect(h['x-content-type-options']).toBe('nosniff')
  expect(h['x-frame-options']).toBe('DENY')
  expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(h['content-security-policy-report-only'] ?? h['content-security-policy']).toContain("object-src 'none'")
  expect(h['x-powered-by']).toBeUndefined()
  for (const path of ['/admin', '/admin/login']) expect((await request.get(path)).headers()['x-robots-tag'], path).toBe('noindex, nofollow')
})

test('the sign-in endpoint refuses requests from other websites', async ({ request }) => {
  const res = await request.post('/api/auth/session', { headers: { origin: 'https://evil.example' }, data: { idToken: 'x' } })
  expect(res.status()).toBe(403)
  expect(res.headers()['cache-control']).toBe('no-store')
})

test('redirects: /en → /, old admin tabs → ?tab=, unknown pages → 404', async ({ request }) => {
  for (const [from, to] of [['/en', '/'], ['/admin/reviews', '/admin?tab=reviews'], ['/admin/info', '/admin?tab=info'], ['/admin/admins', '/admin?tab=admins']]) {
    const res = await request.get(from, { maxRedirects: 0 })
    expect(res.status(), from).toBe(308)
    expect(res.headers().location, from).toBe(to)
  }
  for (const path of ['/fr', '/ka/menu', '/admin/settings']) expect((await request.get(path)).status(), path).toBe(404)
})
