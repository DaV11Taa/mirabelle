import { describe, expect, it } from 'vitest'
import seed from '@/data/seed.json'
import { productInputSchema, productSchema, reviewInputSchema, settingsSchema } from '@/lib/schema'

describe('reviewInputSchema (same limits as the original form)', () => {
  const ok = { name: '  Nino   K. ', rating: '5', text: 'The babka was still warm.' }
  it('accepts a normal review and tidies the name', () => {
    const r = reviewInputSchema.parse(ok)
    expect(r).toEqual({ name: 'Nino K.', rating: 5, text: 'The babka was still warm.' })
  })
  it.each([
    ['name too short', { ...ok, name: 'N' }, 'name'],
    ['name with markup', { ...ok, name: '<b>Nino</b>' }, 'name'],
    ['rating out of range', { ...ok, rating: 6 }, 'rating'],
    ['rating missing', { ...ok, rating: '' }, 'rating'],
    ['text too short', { ...ok, text: 'ok' }, 'text'],
    ['text too long', { ...ok, text: 'x'.repeat(501) }, 'text'],
  ])('rejects %s', (_, input, field) => {
    const r = reviewInputSchema.safeParse(input)
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path[0]).toBe(field)
  })
})

describe('productInputSchema', () => {
  const base = productSchema.parse(seed.products[0])
  it('requires a Georgian photo description when there is a photo', () => {
    const r = productInputSchema.safeParse({ ...base, alt: { ka: '', en: 'x' } })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(['alt', 'ka'])
  })
  it('rounds prices to tetri', () => {
    expect(productSchema.parse({ ...base, price: 5.555 }).price).toBe(5.56)
  })
  it('requires the Georgian name', () => {
    expect(productSchema.safeParse({ ...base, name: { ka: ' ', en: 'Bun' } }).success).toBe(false)
  })
})

describe('settingsSchema', () => {
  it('accepts the seed settings', () => {
    expect(settingsSchema.safeParse(seed.settings).success).toBe(true)
  })
  it('rejects bad times and non-https links', () => {
    const hours = [...seed.settings.hours]
    hours[0] = { open: '8:30', close: '21:00' }
    expect(settingsSchema.safeParse({ ...seed.settings, hours }).success).toBe(false)
    expect(settingsSchema.safeParse({ ...seed.settings, mapsUrl: 'javascript:alert(1)' }).success).toBe(false)
  })
})

describe('more validation rules', () => {
  const settings = seed.settings
  const product = productSchema.parse(seed.products[0])
  it.each([
    ['+995555123456', true],
    ['555123456', true],
    ['+995 555 12', false],
    ['123', false],
    ['tel:555123456', false],
  ])('phone %s → %s', (phone, ok) => {
    expect(settingsSchema.safeParse({ ...settings, phone }).success).toBe(ok)
  })
  it.each([
    ['', true],
    ['+995555123456', true],
    ['555 12', false],
    ['https://wa.me/995555', false],
  ])('WhatsApp number %s → %s (optional, same rules as phone)', (whatsapp, ok) => {
    expect(settingsSchema.safeParse({ ...settings, whatsapp }).success).toBe(ok)
  })
  it('an old settings document without a WhatsApp number still loads', () => {
    expect(settingsSchema.parse({ ...settings, whatsapp: undefined }).whatsapp).toBe('')
  })
  it('needs exactly 7 days of hours, each valid or closed', () => {
    expect(settingsSchema.safeParse({ ...settings, hours: settings.hours.slice(0, 6) }).success).toBe(false)
    expect(settingsSchema.safeParse({ ...settings, hours: [...settings.hours.slice(0, 6), null] }).success).toBe(true)
    expect(settingsSchema.safeParse({ ...settings, hours: [...settings.hours.slice(0, 6), { open: '24:00', close: '10:00' }] }).success).toBe(false)
  })
  it('keeps map coordinates on Earth', () => {
    expect(settingsSchema.safeParse({ ...settings, geo: { lat: 91, lng: 0 } }).success).toBe(false)
    expect(settingsSchema.safeParse({ ...settings, geo: { lat: 42.27, lng: 42.7 } }).success).toBe(true)
  })
  it('allows only http(s) links, or empty', () => {
    for (const url of ['', 'https://instagram.com/x', 'http://example.ge']) {
      expect(settingsSchema.safeParse({ ...settings, social: { instagram: url, facebook: '', tiktok: '' } }).success, url).toBe(true)
    }
    for (const url of ['ftp://x.ge', 'data:text/html,hi', 'instagram.com/x']) {
      expect(settingsSchema.safeParse({ ...settings, social: { instagram: url, facebook: '', tiktok: '' } }).success, url).toBe(false)
    }
  })
  it.each([
    ['babka', true], ['shotis-puri', true], ['a1', true],
    ['a', false], ['-babka', false], ['babka-', false], ['Babka', false], ['bab ka', false], ['x'.repeat(61), false],
  ])('product ID %s → %s', (id, ok) => {
    expect(productSchema.safeParse({ ...product, id }).success).toBe(ok)
  })
  it('limits prices, badges, allergens, hero slots and focus points', () => {
    expect(productSchema.safeParse({ ...product, price: -1 }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, price: 10001 }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, price: null }).success).toBe(true)
    expect(productSchema.safeParse({ ...product, badge: 'bestseller' }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, allergens: ['gluten', 'plutonium'] }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, heroSlot: 5 }).success).toBe(false)
    expect(productSchema.safeParse({ ...product, focus: { x: 101, y: 50 } }).success).toBe(false)
  })
  it('accepts only safe characters in photo IDs', () => {
    const image = (publicId: string) => productSchema.safeParse({ ...product, image: { publicId, width: 10, height: 10 } }).success
    expect(image('mirabelle/products/babka-1a2b')).toBe(true)
    expect(image('/seed/babka.jpg')).toBe(true)
    expect(image('a"b')).toBe(false)
    expect(image('a b')).toBe(false)
    expect(image('<script>')).toBe(false)
  })
  it('fills defaults for optional product fields', () => {
    const minimal = productSchema.parse({ id: 'bun', name: { ka: 'ფუნთუშა' }, desc: {}, notes: {}, unit: {}, size: {}, ingredients: {}, alt: {}, pairNote: {}, categoryId: 'pastries', price: 2, order: 1 })
    expect(minimal).toMatchObject({ available: true, visible: true, allergens: [], image: null, badge: null, heroSlot: null, pairId: null, focus: { x: 50, y: 50 } })
    expect(minimal.name.en).toBe('')
  })
  it('rejects control characters in review names and trims review text', () => {
    expect(reviewInputSchema.safeParse({ name: 'Ni\u0007no', rating: 5, text: 'Lovely place.' }).success).toBe(false)
    expect(reviewInputSchema.parse({ name: 'Nino', rating: 5, text: '   Lovely place.   ' }).text).toBe('Lovely place.')
    expect(reviewInputSchema.safeParse({ name: 'Nino', rating: 4.5, text: 'Lovely place.' }).success).toBe(false)
  })
})
