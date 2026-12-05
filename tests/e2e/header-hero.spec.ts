import { expect, test, type Page } from '@playwright/test'

/* The call menu in the header, the hero photos that open a menu item, and Georgian type. */

const detailBox = (page: Page) =>
  page.evaluate(() => {
    const header = document.querySelector('header.top')!.getBoundingClientRect().bottom
    const d = document.querySelector('#menu .detail')!.getBoundingClientRect()
    return { header, top: d.top, bottom: d.bottom, vh: window.innerHeight }
  })

for (const size of [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1280, height: 640 },
]) {
  test(`a hero photo opens its item with the whole photo in view (${size.width}×${size.height})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'phones open the item under the list instead')
    await page.setViewportSize(size)
    await page.goto('/ka')
    const hrefs = await page.locator('.hero a.d').evaluateAll((as) => as.map((a) => a.getAttribute('href')!))
    // The first photo is the item already selected on load: it used to only half-scroll.
    for (const href of [hrefs[0], hrefs[1], hrefs[0]]) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await page.locator(`.hero a.d[href="${href}"]`).click()
      await expect(page).toHaveURL(new RegExp(`${href}$`))
      await expect(page.locator('#list [aria-current="true"]')).toHaveCount(1)
      await expect
        .poll(async () => {
          const b = await detailBox(page)
          return b.top >= b.header - 1 && b.bottom <= b.vh + 1 && b.top < b.vh / 2
        }, { timeout: 5000 })
        .toBe(true)
      const id = href.replace('#item-', '')
      await expect(page.locator(`#item-${id} button`)).toHaveAttribute('aria-current', 'true')
    }
  })
}

test('the phone button offers a call or WhatsApp', async ({ page }) => {
  await page.goto('/')
  const button = page.locator('header').getByRole('button', { name: 'Call or message us' })
  await expect(button).toHaveAttribute('href', /^tel:\+?\d{7,15}$/)
  await expect(button).toHaveText('')
  await button.click()
  const items = page.getByRole('menuitem')
  await expect(items).toHaveCount(2)
  await expect(items.nth(0)).toHaveAttribute('href', /^tel:\+?\d{7,15}$/)
  await expect(items.nth(1)).toHaveAttribute('href', /^https:\/\/wa\.me\/\d{7,15}$/)
  await expect(items.nth(1)).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(button).toBeFocused()
  // The Visit section offers WhatsApp too.
  await expect(page.locator('.vlinks a[href^="https://wa.me/"]')).toHaveCount(1)
})

test('without JavaScript the phone button still dials', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const page = await ctx.newPage()
  await page.goto('/')
  await expect(page.locator('header .tel')).toHaveAttribute('href', /^tel:/)
  await ctx.close()
})

test('Georgian page: "Artisan bakery" stays English, Georgian letters match the English size', async ({ page }) => {
  await page.goto('/ka')
  const first = page.locator('.hero .sub span').first()
  await expect(first).toHaveText('Artisan bakery')
  await expect(first).toHaveAttribute('lang', 'en')
  expect(await first.evaluate((e) => getComputedStyle(e).fontStyle)).toBe('italic')
  const ratios = await page.evaluate(async () => {
    await document.fonts.ready
    const root = getComputedStyle(document.documentElement)
    const c = document.createElement('canvas').getContext('2d')!
    const ascent = (family: string, text: string) => {
      c.font = `500 100px ${family}`
      return c.measureText(text).actualBoundingBoxAscent
    }
    const serif = root.getPropertyValue('--font-serif-ka').trim()
    const sans = root.getPropertyValue('--font-sans-ka').trim()
    await Promise.all([document.fonts.load(`500 100px ${serif}`, 'ა'), document.fonts.load(`500 100px ${sans}`, 'ა')])
    return {
      serif: ascent(serif, 'ა') / ascent(root.getPropertyValue('--font-fraunces').trim(), 'x'),
      sans: ascent(sans, 'ა') / ascent(root.getPropertyValue('--font-instrument').trim(), 'x'),
    }
  })
  // Georgian letter body ≈ Latin lowercase height (it was 25% taller before).
  for (const r of Object.values(ratios)) {
    expect(r).toBeGreaterThan(0.9)
    expect(r).toBeLessThan(1.12)
  }
})

for (const size of [
  { width: 320, height: 568 }, // iPhone SE
  { width: 390, height: 664 }, // iPhone 13 with Safari's toolbars
  { width: 430, height: 740 }, // iPhone Pro Max with toolbars
  { width: 412, height: 839 }, // Pixel 7
]) {
  for (const path of ['/', '/ka']) {
    test(`phone ${size.width}×${size.height} ${path}: the whole first screen sits above the quick-links bar`, async ({ page }, info) => {
      test.skip(info.project.name !== 'phone', 'phone layout')
      await page.setViewportSize(size)
      await page.goto(path)
      await page.waitForTimeout(1500) // entrance animations
      const r = await page.evaluate(() => {
        const g = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        const discs = [...document.querySelectorAll('.hero .d')].map((d) => d.getBoundingClientRect())
        return {
          subBottom: g('.hero .sub').bottom,
          barTop: g('.bar').top,
          header: g('header.top').bottom,
          discTop: Math.min(...discs.map((d) => d.top)),
          discLeft: Math.min(...discs.map((d) => d.left)),
          discRight: Math.max(...discs.map((d) => d.right)),
          discWidth: Math.max(...discs.map((d) => d.width)),
        }
      })
      expect(r.subBottom, 'wordmark and "Artisan bakery" line above the bar').toBeLessThanOrEqual(r.barTop)
      expect(r.discTop, 'circles below the header').toBeGreaterThanOrEqual(r.header - 4)
      expect(r.discLeft).toBeGreaterThanOrEqual(0)
      expect(r.discRight).toBeLessThanOrEqual(size.width)
      expect(r.discWidth, 'the big circle stays a real photo, not a dot').toBeGreaterThan(90)
    })
  }
}
