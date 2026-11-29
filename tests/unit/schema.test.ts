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
