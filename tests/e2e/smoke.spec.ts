import { expect, test, type Page } from '@playwright/test'

function collectErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  return errors
}

test('Georgian home page is complete without JavaScript-only content', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ka')
  await expect(page.locator('h1')).toContainText('mirabelle')
  await expect(page.locator('#list li')).toHaveCount(18)
  await expect(page.locator('address').first()).toContainText('ქუთაისი')
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}')
  expect(ld['@graph'][1]['@type']).toBe('Bakery')
  await expect(page.locator('.status')).toBeVisible()
  expect(errors).toEqual([])
})

test('English page and language switch', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'English version' }).click()
  await expect(page).toHaveURL(/\/en$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'At the counter' })).toBeVisible()
})

test('menu: filter, select, keyboard and deep links', async ({ page }) => {
  await page.goto('/en')
  await page.getByRole('button', { name: 'Coffee and tea' }).click()
  await expect(page.locator('#list li')).toHaveCount(6)
  await page.getByRole('button', { name: /^Espresso/ }).click()
  await expect(page.locator('.txt h3')).toHaveText('Espresso')
  await expect(page).toHaveURL(/#item-espresso$/)
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.txt h3')).toHaveText('Americano')
  // "Pairs with" jumps to the paired item and resets the filter
  await page.locator('.plink').click()
  await expect(page.locator('#list li')).toHaveCount(18)
  await expect(page.locator('.txt h3')).toHaveText('Burnt cheesecake')

  await page.goto('/en#item-shotis')
  await expect(page.locator('.txt h3')).toHaveText('Shotis puri')
})

test('review form validates and talks to the server', async ({ page }) => {
  await page.goto('/en#reviews')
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
  // Demo mode has no database, so the server answers "unavailable" — proving the round trip works.
  await expect(page.getByText('Reviews can’t be sent right now. Please try again later.')).toBeVisible()
})

test('admin explains that setup is needed when Firebase is not connected', async ({ page }) => {
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'საჭიროა გამართვა' })).toBeVisible()
  await page.goto('/admin/login')
  await expect(page.getByRole('heading', { name: 'შესვლა' })).toBeVisible()
  await page.getByRole('button', { name: 'In English' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('unknown pages return a bilingual 404', async ({ page }) => {
  for (const path of ['/no-such-page', '/a/b/c']) {
    const res = await page.goto(path)
    expect(res?.status(), path).toBe(404)
    await expect(page.getByRole('heading', { name: 'გვერდი ვერ მოიძებნა' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to the bakery' })).toBeVisible()
  }
})

test('header fits on small phones', async ({ page }) => {
  for (const width of [360, 375, 390, 412]) {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/', '/en']) {
      await page.goto(path)
      const overflow = await page.evaluate(() => {
        const nav = document.querySelector('.top nav')!.getBoundingClientRect()
        return nav.right - window.innerWidth
      })
      expect(overflow, `header overflows at ${width}px on ${path}`).toBeLessThanOrEqual(0)
    }
  }
})
