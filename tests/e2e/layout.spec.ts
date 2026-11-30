import { expect, test } from '@playwright/test'

/* Layout across screen sizes, scaling on large monitors, hidden scrollbars, theme. */

const WIDTHS = [320, 360, 390, 414, 600, 700, 701, 768, 820, 1000, 1001, 1024, 1280, 1366, 1440, 1536, 1920, 2560, 3840]

test('nothing sticks out sideways at any screen width', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'covers all widths once')
  test.setTimeout(120_000)
  const problems: string[] = []
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: Math.max(640, Math.round(width * 0.6)) })
    for (const path of ['/', '/ka']) {
      await page.goto(path)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      if (over > 0) problems.push(`${path} at ${width}px: ${over}px too wide`)
    }
  }
  expect(problems).toEqual([])
})

test('large monitors show the same picture as a 1440px screen, only bigger', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'desktop sizes')
  const measure = async (width: number) => {
    await page.setViewportSize({ width, height: Math.round((width * 9) / 16) })
    await page.goto('/')
    return page.evaluate(() => {
      const w = window.innerWidth
      const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect()
      return {
        root: parseFloat(getComputedStyle(document.documentElement).fontSize),
        detail: rect('.detail').width / w,
        list: rect('#list').width / w,
        h2: parseFloat(getComputedStyle(document.querySelector('#menu h2')!).fontSize) / w,
        header: rect('.top').height / w,
      }
    })
  }
  const base = await measure(1440)
  expect(base.root).toBe(16)
  for (const width of [1920, 2560, 2880]) {
    const m = await measure(width)
    expect(m.root).toBeCloseTo((16 * width) / 1440, 1)
    for (const k of ['detail', 'list', 'h2', 'header'] as const) expect(m[k], `${k} at ${width}px`).toBeCloseTo(base[k], 2)
  }
})

test('laptops, tablets and phones keep the normal text size', async ({ page }) => {
  for (const width of [375, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), `${width}px`).toBe('16px')
  }
})

test('scrollbars are hidden, but the page still scrolls', async ({ page }) => {
  await page.goto('/')
  const info = await page.evaluate(() => ({
    gutter: window.innerWidth - document.documentElement.clientWidth,
    style: getComputedStyle(document.documentElement).scrollbarWidth,
    scrollable: document.documentElement.scrollHeight > window.innerHeight,
  }))
  expect(info).toEqual({ gutter: 0, style: 'none', scrollable: true })
  await page.mouse.wheel(0, 1200)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.goto('/admin/login')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe('none')
})

test('the review note is larger than body text', async ({ page }) => {
  await page.goto('/')
  const [note, body] = await page.evaluate(() => [
    parseFloat(getComputedStyle(document.querySelector('.rnote')!).fontSize),
    parseFloat(getComputedStyle(document.body).fontSize),
  ])
  expect(note).toBeGreaterThan(body * 1.2)
})

test('dark theme: the switch changes it and it is remembered', async ({ page }) => {
  await page.goto('/')
  const theme = () => page.locator('html').getAttribute('data-theme')
  expect(await theme()).toBe('light')
  const bodyBg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  const light = await bodyBg()
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  expect(await theme()).toBe('dark')
  await expect.poll(bodyBg).toBe('rgb(29, 19, 17)') // after the colour transition
  await page.reload()
  expect(await theme()).toBe('dark')
  expect(await bodyBg()).toBe('rgb(29, 19, 17)')
  expect(light).not.toBe('rgb(29, 19, 17)')
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  expect(await theme()).toBe('light')
})

test('a broken stored theme falls back to light', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mirabelle:theme', '{not json'))
  await page.goto('/')
  expect(await page.locator('html').getAttribute('data-theme')).toBe('light')
})

test('all sections are visible even if the page script never runs', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false })
  const page = await ctx.newPage()
  await page.goto('/')
  await expect(page.locator('#list li')).toHaveCount(18)
  await expect(page.locator('address').first()).toBeVisible()
  await ctx.close()
})

test('menu: every category filter shows only its products', async ({ page }) => {
  await page.goto('/')
  const cats = page.locator('.cats button')
  const names = await cats.allTextContents()
  let total = 0
  for (const name of names.slice(1)) {
    await page.locator('.cats').getByRole('button', { name, exact: true }).click()
    const n = await page.locator('#list li').count()
    expect(n, name).toBeGreaterThan(0)
    total += n
  }
  expect(total).toBe(18)
  await page.locator('.cats').getByRole('button', { name: 'All', exact: true }).click()
  await expect(page.locator('#list li')).toHaveCount(18)
})

test('the opening status and map have accessible names', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.status').first()).toHaveText(/Open now|Closed/)
  await expect(page.locator('.map iframe')).toHaveAttribute('title', 'Map showing Mirabelle')
})
