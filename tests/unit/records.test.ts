import { beforeEach, describe, expect, it, vi } from 'vitest'
import seed from '@/data/seed.json'
import { fakeFirestore, ts, type FakeFirestore } from '../helpers/fake-firestore'

vi.mock('server-only', () => ({}))
let fs: FakeFirestore
vi.mock('@/lib/server/firebase', () => ({ db: () => fs.db }))
const { readCategories, readProducts, readReviews, readSettings, toReview } = await import('@/lib/server/records')

beforeEach(() => {
  fs = fakeFirestore()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('reading Firestore documents', () => {
  it('falls back to the seed business info before the first save', async () => {
    expect((await readSettings()).name).toBe(seed.settings.name)
  })
  it('falls back to the seed business info when the stored document is broken', async () => {
    fs.seed('settings/site', { name: '' })
    expect((await readSettings()).name).toBe(seed.settings.name)
  })
  it('skips hand-edited products that are invalid instead of breaking the page', async () => {
    const [a, b] = seed.products
    fs.seed(`products/${a.id}`, { ...a, order: 2 })
    fs.seed(`products/${b.id}`, { ...b, order: 1 })
    fs.seed('products/broken', { name: 'no georgian name object', order: 0 })
    const products = await readProducts()
    expect(products.map((p) => p.id)).toEqual([b.id, a.id]) // sorted by order, broken one skipped
    expect(console.warn).toHaveBeenCalledOnce()
  })
  it('sorts categories by their order', async () => {
    fs.seed('categories/breads', { name: { ka: 'ბ', en: 'B' }, order: 2 })
    fs.seed('categories/cakes', { name: { ka: 'ა', en: 'A' }, order: 1 })
    expect((await readCategories()).map((c) => c.id)).toEqual(['cakes', 'breads'])
  })
})

describe('reviews', () => {
  const doc = (id: string, data: Record<string, unknown>) => ({ id, data: () => data }) as never
  it('normalises a stored review', () => {
    expect(toReview(doc('x', { name: 'Nino', text: 'Great', rating: 4.6, lang: 'en', status: 'published', createdAt: ts('2026-11-01T10:00:00Z') }))).toEqual({
      id: 'x', name: 'Nino', text: 'Great', rating: 5, lang: 'en', status: 'published', createdAt: '2026-11-01T10:00:00.000Z',
    })
  })
  it('clamps ratings to 1–5 and fills in safe defaults', () => {
    const r = toReview(doc('y', { name: 'A', text: 'B', rating: 99, lang: 'fr', status: 'weird' }))!
    expect(r.rating).toBe(5)
    expect(r.lang).toBe('ka')
    expect(r.status).toBe('pending') // an unknown status never makes a review public
    expect(r.createdAt).toBe(new Date(0).toISOString())
    expect(toReview(doc('z', { name: 'A', text: 'B', rating: -3 }))!.rating).toBe(1)
  })
  it('rejects documents missing required fields', () => {
    expect(toReview(doc('a', { text: 'B', rating: 3 }))).toBeNull()
    expect(toReview(doc('b', { name: 'A', rating: 3 }))).toBeNull()
    expect(toReview(doc('c', { name: 'A', text: 'B', rating: '3' }))).toBeNull()
    expect(toReview({ id: 'd', data: () => undefined } as never)).toBeNull()
  })
  it('reads only the requested status, newest first', async () => {
    fs.seed('reviews/old', { name: 'Old', text: 'x', rating: 5, status: 'published', createdAt: ts('2026-01-01T00:00:00Z') })
    fs.seed('reviews/new', { name: 'New', text: 'x', rating: 5, status: 'published', createdAt: ts('2026-06-01T00:00:00Z') })
    fs.seed('reviews/wait', { name: 'Wait', text: 'x', rating: 5, status: 'pending', createdAt: ts('2026-07-01T00:00:00Z') })
    expect((await readReviews('published')).map((r) => r.id)).toEqual(['new', 'old'])
    expect((await readReviews('pending')).map((r) => r.id)).toEqual(['wait'])
  })
})
