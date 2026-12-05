import { describe, expect, it } from 'vitest'
import { HERO_SLOTS } from '@/lib/hero-slots'
import { buildView, countLabel, directionsUrl, whatsappUrl } from '@/lib/view'
import { review, seedData } from '../helpers/data'

describe('menu items', () => {
  it('formats prices per language and shows every seed product', () => {
    const d = seedData()
    expect(buildView(d, 'en').menu.items).toHaveLength(d.products.length)
    const croissant = (lang: 'en' | 'ka') => buildView(d, lang).menu.items.find((i) => i.id === 'croissant')!
    expect(croissant('en').price).toBe('4.50 ₾')
    expect(croissant('ka').price).toBe('4,50 ₾')
  })
  it('lists only facts that have a value, in a fixed order', () => {
    const d = seedData()
    d.products[0] = { ...d.products[0], notes: { ka: '', en: '' }, size: { ka: '', en: '' }, allergens: [] }
    const labels = buildView(d, 'en').menu.items[0].facts.map((f) => f.label)
    expect(labels).not.toContain('Taste')
    expect(labels).not.toContain('Size')
    expect(labels).not.toContain('Contains')
    expect(labels.indexOf('Pairs with')).toBeLessThan(labels.indexOf('Serves'))
  })
  it('links "pairs with" to another menu item, or shows the free-text note', () => {
    const d = seedData()
    const babka = buildView(d, 'en').menu.items.find((i) => i.id === 'babka')!
    const pair = babka.facts.find((f) => f.label === 'Pairs with')!
    expect(pair.pairId).toBe('espresso')
    expect(pair.value).toBe('Espresso')

    d.products = d.products.map((p) => (p.id === 'babka' ? { ...p, pairId: null, pairNote: { ka: 'კარაქი', en: 'Salted butter' } } : p))
    const note = buildView(d, 'en').menu.items.find((i) => i.id === 'babka')!.facts.find((f) => f.label === 'Pairs with')!
    expect(note).toEqual({ label: 'Pairs with', value: 'Salted butter' })
  })
  it('ignores a pairing to a product that is not on the page', () => {
    const d = seedData()
    d.products = d.products.filter((p) => p.id !== 'espresso')
    const pair = buildView(d, 'en').menu.items.find((i) => i.id === 'babka')!.facts.find((f) => f.label === 'Pairs with')
    expect(pair?.pairId).toBeUndefined()
  })
  it('translates badges and allergens', () => {
    const d = seedData()
    const babka = (lang: 'en' | 'ka') => buildView(d, lang).menu.items.find((i) => i.id === 'babka')!
    expect(babka('en').badge).toBe('Signature')
    expect(babka('en').facts.find((f) => f.label === 'Contains')!.value).toBe('Gluten, Milk, Eggs')
    expect(babka('ka').badge).not.toBe('Signature')
  })
  it('passes the photo focus point through as CSS', () => {
    const d = seedData()
    d.products[0] = { ...d.products[0], focus: { x: 20, y: 75 } }
    expect(buildView(d, 'en').menu.items[0].image?.focus).toBe('20% 75%')
  })
  it('hides categories with no products', () => {
    const d = seedData()
    d.products = d.products.filter((p) => p.categoryId !== d.categories[0].id)
    expect(buildView(d, 'en').menu.cats.map((c) => c.id)).not.toContain(d.categories[0].id)
  })
})

describe('hero circles', () => {
  it('only uses products that have a slot and a photo, in slot order', () => {
    const d = seedData()
    d.products = d.products.map((p) => (p.id === 'tart' ? { ...p, image: null } : p))
    const hero = buildView(d, 'en').hero
    expect(hero.map((h) => h.id)).toEqual(['babka', 'lemon', 'basque'])
    expect(hero[0].slot).toBe(HERO_SLOTS[1])
  })
})

describe('business info', () => {
  it('adds the country to the English address only', () => {
    expect(buildView(seedData(), 'en').info.address).toMatch(/Kutaisi, Georgia$/)
    expect(buildView(seedData(), 'ka').info.address).not.toMatch(/Georgia/)
  })
  it('never breaks the phone number across lines', () => {
    const d = seedData()
    d.site.phoneDisplay = '+995 555 12 34 56'
    expect(buildView(d, 'en').info.phoneDisplay).toBe('+995 555 12 34 56')
  })
  it('links WhatsApp to the phone number, or to its own number when one is set', () => {
    expect(whatsappUrl('+995 568-88 00 32')).toBe('https://wa.me/995568880032')
    const d = seedData()
    d.site.phone = '+995568880032'
    expect(buildView(d, 'en').info.whatsappUrl).toBe('https://wa.me/995568880032')
    d.site.whatsapp = '+995555000111'
    expect(buildView(d, 'ka').info.whatsappUrl).toBe('https://wa.me/995555000111')
  })
  it('lists only the social links that are filled in', () => {
    const d = seedData()
    d.site.social = { instagram: 'https://instagram.com/mirabelle', facebook: '', tiktok: '' }
    expect(buildView(d, 'en').info.social).toEqual([{ label: 'Instagram', url: 'https://instagram.com/mirabelle' }])
  })
  it('embeds the map in the page language', () => {
    expect(buildView(seedData(), 'ka').info.mapEmbedUrl).toMatch(/^https:\/\/www\.google\.com\/maps\?q=.+&hl=ka&output=embed$/)
  })
  it('uses the owner’s Google Maps link for directions when set, otherwise a search', () => {
    const d = seedData()
    d.site.mapsUrl = ''
    expect(directionsUrl(d)).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Mirabelle/)
    d.site.mapsUrl = 'https://maps.app.goo.gl/abc'
    expect(directionsUrl(d)).toBe('https://maps.app.goo.gl/abc')
  })
})

describe('reviews', () => {
  it('passes reviews through with a formatted date and the stats', () => {
    const d = seedData([review(5, 0), review(3, 1)])
    const v = buildView(d, 'en')
    expect(v.reviews).toHaveLength(2)
    expect(v.reviews[0].date).toBe('1 Dec 2026')
    expect(v.stats.total).toBe(2)
  })
  it('counts reviews with the right word form', () => {
    expect(countLabel(1, 'en')).toBe('1 review')
    expect(countLabel(0, 'en')).toBe('0 reviews')
    expect(countLabel(12, 'en')).toBe('12 reviews')
    expect(countLabel(12, 'ka')).toBe('12 შეფასება')
  })
})
