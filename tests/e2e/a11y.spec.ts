import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/* Automated accessibility scan (WCAG 2.2 A/AA rules that can be checked by a machine),
   plus keyboard, motion and touch-size checks. */

async function scan(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  return violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join('\n    ')}`)
}
async function revealAll(page: Page) {
  // Sections fade in on scroll; show them all so the scan sees the final colours.
  await page.evaluate(() => document.querySelectorAll('.rv').forEach((el) => el.classList.add('in')))
  await page.waitForTimeout(900)
}

for (const theme of ['light', 'dark'] as const) {
  for (const path of ['/', '/ka']) {
    test(`no accessibility violations: ${path} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('mirabelle:theme', JSON.stringify(t)), theme)
      await page.goto(path)
      await revealAll(page)
      expect(await scan(page)).toEqual([])
    })
  }
}

for (const path of ['/admin/login', '/admin', '/no-such-page', '/a/b/c']) {
  test(`no accessibility violations: ${path}`, async ({ page }) => {
    await page.goto(path)
    expect(await scan(page)).toEqual([])
  })
}

test('reviews section with the rating filter open has no violations', async ({ page }) => {
  await page.goto('/#reviews')
  await revealAll(page)
  expect(await new AxeBuilder({ page }).include('#reviews').withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze().then((r) => r.violations.map((v) => v.id))).toEqual([])
})

test('keyboard: the skip link comes first and jumps to the content', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'keyboard navigation is a desktop concern')
  await page.goto('/')
  await page.keyboard.press('Tab')
  const skip = page.locator(':focus')
  await expect(skip).toHaveText('Skip to content')
  await expect(skip).toBeVisible()
  const outline = await skip.evaluate((el) => getComputedStyle(el).outlineStyle)
  expect(outline).not.toBe('none')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#top$/)
  expect(await page.evaluate(() => document.querySelector('#top')?.tagName)).toBe('MAIN')
  // The next Tab continues inside the main content, past the header.
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('main')))).toBe(true)
})

test('keyboard: every focusable element shows a visible focus ring', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'keyboard navigation is a desktop concern')
  await page.goto('/')
  const missing: string[] = []
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const r = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      // Focus inside the embedded Google map is drawn by Google's own page (checked by hand: it shows a ring).
      if (!el || el === document.body || el.tagName === 'IFRAME') return null
      const s = getComputedStyle(el)
      const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'
      return { visible, label: `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"` }
    })
    if (r && !r.visible) missing.push(r.label)
  }
  expect(missing).toEqual([])
})

test('reduced motion: the seal stops turning and sections appear without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  expect(await page.locator('.ring').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  expect(await page.locator('.ring').first().evaluate((el) => getComputedStyle(el).animationName)).not.toBe('none')
})

test('phones: buttons and links are big enough to tap (at least 24×24 px)', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'touch targets matter on phones')
  await page.goto('/')
  await revealAll(page)
  const small = await page.locator('a[href], button, select, input:not([type=hidden]):not(.hp), textarea, [role=button]').evaluateAll((els) =>
    els
      .filter((el) => {
        const r = el.getBoundingClientRect()
        const s = getComputedStyle(el)
        if (s.visibility === 'hidden' || s.display === 'none' || r.width === 0 || r.height === 0) return false
        if (el.closest('[hidden], .vh, .skip')) return false
        // Inline links inside running text are exempt (WCAG 2.5.8).
        if (el.tagName === 'A' && s.display === 'inline' && el.closest('p, dd, li') && !el.closest('nav')) return false
        // Radio inputs are visually replaced by their larger star labels.
        if ((el as HTMLInputElement).type === 'radio') return false
        return r.width < 24 || r.height < 24
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 25)}" ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`),
  )
  expect(small).toEqual([])
})
