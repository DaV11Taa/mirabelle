import { expect, test, type Page } from '@playwright/test'

function collectErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  return errors
}

test('English home page (default) is complete without JavaScript-only content', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('h1')).toContainText('mirabelle')
  await expect(page.locator('#list li')).toHaveCount(18)
  await expect(page.locator('address').first()).toContainText('Kutaisi')
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}')
  expect(ld['@graph'][1]['@type']).toBe('Bakery')
  await expect(page.locator('.status')).toBeVisible()
  // The map is shown directly (loads lazily), not behind a button.
  await expect(page.locator('.map iframe')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('GEO / ENG switch and language URLs', async ({ page }) => {
  await page.goto('/')
  const langs = page.locator('nav.langs')
  await expect(langs.getByRole('link', { name: 'ENG' })).toHaveAttribute('aria-current', 'page')
  await langs.getByRole('link', { name: 'GEO' }).click()
  await expect(page).toHaveURL(/\/ka$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ka')
  await expect(page.getByRole('heading', { name: 'ვიტრინიდან' })).toBeVisible()
  await expect(page.locator('nav.langs').getByRole('link', { name: 'GEO' })).toHaveAttribute('aria-current', 'page')
  // The old English address now redirects to the default.
  await page.goto('/en')
  await expect(page).toHaveURL(/\/$/)
})

test('menu: filter, select, keyboard, deep links and sold-out sticker', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Coffee and tea' }).click()
  await expect(page.locator('#list li')).toHaveCount(6)
  await page.getByRole('button', { name: /^Espresso/ }).click()
  await expect(page.locator('.txt h3')).toHaveText('Espresso')
  await expect(page).toHaveURL(/#item-espresso$/)
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.txt h3')).toHaveText('Americano')
  await page.locator('.plink').click()
  await expect(page.locator('#list li')).toHaveCount(18)
  await expect(page.locator('.txt h3')).toHaveText('Burnt cheesecake')
  await expect(page.locator('.stage .badge-bl')).toHaveCount(0)

  await page.goto('/#item-honeycake')
  await expect(page.locator('.txt h3')).toHaveText('Honey cake')
  await expect(page.locator('.stage .badge-bl')).toHaveText('Sold out')

  await page.goto('/#item-shotis')
  await expect(page.locator('.txt h3')).toHaveText('Shotis puri')
})

test('menu photo stays in place whatever the length of the title and text', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'phones show the photo above the text, so nothing can shift')
  await page.goto('/')
  const photoTop = async (id: string) => {
    await page.locator('#list').getByRole('button', { name: new RegExp(`^${id}`) }).click()
    await expect(page.locator('.txt h3')).toHaveText(id)
    return page.evaluate(() => {
      const d = document.querySelector('.detail')!.getBoundingClientRect()
      const s = document.querySelector('.detail .arch')!.getBoundingClientRect()
      return Math.round(s.top - d.top)
    })
  }
  const first = await photoTop('Lemon meringue cheesecake')
  for (const name of ['Espresso', 'Chocolate babka bun', 'Lobiani', 'Burnt cheesecake']) {
    expect(await photoTop(name), name).toBe(first)
  }
})

test('reviews: thank-you note is shown even before the first review', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.rnote')).toHaveText('We always appreciate your honest feedback.')
  await page.goto('/ka')
  await expect(page.locator('.rnote')).toHaveText('ყოველთვის ვაფასებთ თქვენს გულწრფელ შეფასებას.')
})

test('review form validates and talks to the server', async ({ page }) => {
  await page.goto('/#reviews', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Please enter your name first.' })).toBeVisible()
  await page.getByLabel('Your name').fill('Test Visitor')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Post review' }).click()
  await expect(page.getByText('Please choose a star rating.')).toBeVisible()
  await page.getByText('4 stars').click({ force: true })
  await page.getByLabel('Your review').fill('Lovely croissants and kind staff.')
  await page.waitForTimeout(3100) // the server ignores forms filled in under 3 seconds
  await page.getByRole('button', { name: 'Post review' }).click()
  // Demo mode has no database, so the server answers "unavailable", which proves the round trip works.
  await expect(page.getByText('Reviews can’t be sent right now. Please try again later.')).toBeVisible()
})

test('admin explains that setup is needed when Firebase is not connected', async ({ page }) => {
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Setup needed' })).toBeVisible()
  // The tabs are one page now; the old tab addresses redirect to it.
  for (const tab of ['reviews', 'info', 'admins']) {
    await page.goto(`/admin/${tab}`)
    await expect(page).toHaveURL(new RegExp(`/admin\\?tab=${tab}$`))
  }
  await page.goto('/admin/login')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await page.getByRole('button', { name: 'ქართულად' }).click()
  await expect(page.getByRole('heading', { name: 'შესვლა' })).toBeVisible()
})

test('unknown pages return a bilingual 404', async ({ page }) => {
  for (const path of ['/no-such-page', '/a/b/c']) {
    const res = await page.goto(path)
    expect(res?.status(), path).toBe(404)
    await expect(page.getByRole('heading', { name: 'გვერდი ვერ მოიძებნა' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to the bakery' })).toHaveAttribute('href', '/')
  }
})

test('header fits on phones and tablets in both languages', async ({ page }) => {
  for (const width of [360, 375, 390, 412, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/', '/ka']) {
      await page.goto(path)
      const overflow = await page.evaluate(() => document.querySelector('.top .right')!.getBoundingClientRect().right - window.innerWidth)
      expect(overflow, `header overflows at ${width}px on ${path}`).toBeLessThanOrEqual(0)
    }
  }
})
