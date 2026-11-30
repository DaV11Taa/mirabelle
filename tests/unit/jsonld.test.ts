import { describe, expect, it } from 'vitest'
import { buildJsonLd } from '@/lib/jsonld'
import type { PublicData } from '@/lib/schema'
import { seedData } from '../helpers/data'

const urls = { site: 'https://mirabelle.ge', page: 'https://mirabelle.ge/' }
type Node = Record<string, unknown>
const bakery = (d: PublicData, lang: 'en' | 'ka' = 'en') => (buildJsonLd(d, lang, urls)['@graph'] as Node[])[1] as Node & {
  hasMenu?: { hasMenuSection: { name: string; hasMenuItem: Node[] }[] }
}
const items = (d: PublicData) => bakery(d).hasMenu!.hasMenuSection.flatMap((s) => s.hasMenuItem)

describe('structured data (schema.org)', () => {
  it('links the website to the bakery', () => {
    const [site, b] = buildJsonLd(seedData(), 'en', urls)['@graph'] as Node[]
    expect(site['@type']).toBe('WebSite')
    expect((site.publisher as Node)['@id']).toBe(b['@id'])
    expect(b['@id']).toBe('https://mirabelle.ge/#bakery')
  })
  it('gives prices as two-decimal GEL offers with stock status', () => {
    const honeycake = items(seedData()).find((i) => i.name === 'Honey cake')!
    expect(honeycake.offers).toMatchObject({ '@type': 'Offer', priceCurrency: 'GEL', availability: 'https://schema.org/OutOfStock' })
    const croissant = items(seedData()).find((i) => i.name === 'Butter croissant')!
    expect(croissant.offers).toMatchObject({ price: '4.50', availability: 'https://schema.org/InStock' })
  })
  it('leaves out offers for items without a price, and descriptions that are empty', () => {
    const d = seedData()
    d.products[0] = { ...d.products[0], price: null, desc: { ka: '', en: '' } }
    const first = items(d)[0]
    expect(first).not.toHaveProperty('offers')
    expect(first).not.toHaveProperty('description')
  })
  it('includes geo and social links only when set', () => {
    const d = seedData()
    d.site.geo = null
    d.site.social = { instagram: '', facebook: '', tiktok: '' }
    expect(bakery(d)).not.toHaveProperty('geo')
    expect(bakery(d)).not.toHaveProperty('sameAs')
    d.site.geo = { lat: 42.27, lng: 42.7 }
    d.site.social.instagram = 'https://instagram.com/mirabelle'
    expect(bakery(d).geo).toEqual({ '@type': 'GeoCoordinates', latitude: 42.27, longitude: 42.7 })
    expect(bakery(d).sameAs).toEqual(['https://instagram.com/mirabelle'])
  })
  it('lists at most 6 photos, as absolute URLs', () => {
    const images = bakery(seedData()).image as string[]
    expect(images.length).toBeLessThanOrEqual(6)
    for (const url of images) expect(url).toMatch(/^https:\/\//)
  })
  it('skips empty menu sections and is written in the page language', () => {
    const d = seedData()
    d.products = d.products.filter((p) => p.categoryId === d.categories[0].id)
    expect(bakery(d).hasMenu!.hasMenuSection).toHaveLength(1)
    expect(bakery(seedData(), 'ka').hasMenu!.hasMenuSection[0].name).toMatch(/[Ⴀ-ჿ]/)
  })
  it('states the country and a postal address', () => {
    expect(bakery(seedData()).address).toMatchObject({ '@type': 'PostalAddress', addressCountry: 'GE', addressLocality: 'Kutaisi' })
  })
})
