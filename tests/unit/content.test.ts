import { describe, expect, it } from 'vitest'
import seed from '@/data/seed.json'
import { formatDate, formatPrice, hoursLines } from '@/lib/format'
import { buildJsonLd, serializeJsonLd } from '@/lib/jsonld'
import { computeStats } from '@/lib/reviews'
import { categorySchema, productSchema, settingsSchema, type DayHours, type PublicData } from '@/lib/schema'
import { slugify, uniqueSlug } from '@/lib/slug'
import { buildView } from '@/lib/view'

const data = (): PublicData => ({
  site: settingsSchema.parse(seed.settings),
  categories: seed.categories.map((c) => categorySchema.parse(c)),
  products: seed.products.map((p) => productSchema.parse(p)),
  reviews: [],
  stats: computeStats([]),
  year: 2026,
})

describe('seed data', () => {
  const d = data()
  it('every product points at a real category and pairing', () => {
    const cats = new Set(d.categories.map((c) => c.id))
    const ids = new Set(d.products.map((p) => p.id))
    for (const p of d.products) {
      expect(cats.has(p.categoryId)).toBe(true)
      if (p.pairId) expect(ids.has(p.pairId)).toBe(true)
    }
  })
  it('uses each hero circle once', () => {
    const slots = d.products.map((p) => p.heroSlot).filter((s) => s !== null)
    expect(new Set(slots).size).toBe(slots.length)
  })
  it('contains no reviews (the original placeholders must not ship)', () => {
    expect(JSON.stringify(seed)).not.toMatch(/"rating"/)
  })
})

describe('formatting', () => {
  it('formats prices per language', () => {
    expect(formatPrice(4.5, 'en')).toBe('4.50 ₾')
    expect(formatPrice(4.5, 'ka')).toBe('4,50 ₾')
    expect(formatPrice(7, 'en')).toBe('7 ₾')
    expect(formatPrice(null, 'en')).toBe('')
  })
  it('formats dates the same everywhere, in Tbilisi time', () => {
    // 21:30 UTC on the 27th is already the 28th in Tbilisi (UTC+4)
    expect(formatDate('2026-11-27T21:30:00Z', 'en')).toBe('28 Nov 2026')
    expect(formatDate('2026-11-27T21:30:00Z', 'ka')).toBe('28 ნოე. 2026')
  })
  it('describes opening hours in one line when every day is the same', () => {
    expect(hoursLines(data().site.hours, 'en')).toEqual(['Every day, 08:30 – 21:00'])
  })
  it('groups different days and shows closed days', () => {
    const hours = [...Array(5).fill({ open: '08:30', close: '21:00' }), { open: '10:00', close: '18:00' }, null] as DayHours[]
    expect(hoursLines(hours, 'en')).toEqual(['Monday – Friday: 08:30 – 21:00', 'Saturday: 10:00 – 18:00', 'Sunday: Closed'])
    expect(hoursLines(hours, 'ka')[2]).toBe('კვირა: დაკეტილია')
  })
})

describe('view', () => {
  it('falls back to Georgian when English is missing and marks sold-out items', () => {
    const d = data()
    d.products[0] = { ...d.products[0], name: { ka: 'ბაბკა', en: '' } }
    const v = buildView(d, 'en')
    expect(v.menu.items[0].name).toBe('ბაბკა')
    expect(v.menu.items.find((i) => i.id === 'honeycake')?.soldOut).toBe(true)
    expect(v.hero.map((h) => h.id)).toEqual(['babka', 'tart', 'lemon', 'basque'])
  })
})

describe('structured data', () => {
  it('describes the bakery with its menu', () => {
    const ld = JSON.parse(serializeJsonLd(buildJsonLd(data(), 'en', { site: 'https://example.ge', page: 'https://example.ge/en' })))
    const bakery = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'Bakery')
    expect(bakery.address.addressLocality).toBe('Kutaisi')
    expect(bakery.openingHoursSpecification[0].dayOfWeek).toHaveLength(7)
    const items = bakery.hasMenu.hasMenuSection.flatMap((s: { hasMenuItem: unknown[] }) => s.hasMenuItem)
    expect(items).toHaveLength(18)
    expect(bakery).not.toHaveProperty('aggregateRating')
  })
  it('leaves closed days out of the opening hours', () => {
    const d = data()
    d.site.hours = [...d.site.hours.slice(0, 6), null]
    const ld = buildJsonLd(d, 'en', { site: 'https://example.ge', page: 'https://example.ge/en' })
    const bakery = ld['@graph'][1] as { openingHoursSpecification: { dayOfWeek: string[] }[] }
    expect(bakery.openingHoursSpecification.flatMap((s) => s.dayOfWeek)).not.toContain('Sunday')
  })
  it('cannot be broken out of with </script>', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' })
    expect(out).not.toContain('</script>')
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script>')
  })
})

describe('slugs', () => {
  it('transliterates Georgian and keeps them unique', () => {
    expect(slugify('შოთის პური')).toBe('shotis-puri')
    expect(slugify('Pain au chocolat!')).toBe('pain-au-chocolat')
    expect(uniqueSlug('Babka', new Set(['babka', 'babka-2']))).toBe('babka-3')
    expect(uniqueSlug('?', new Set())).toBe('item')
  })
})
