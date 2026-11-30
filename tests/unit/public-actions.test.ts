import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFirestore, type FakeFirestore } from '../helpers/fake-firestore'

vi.mock('server-only', () => ({}))
let fs: FakeFirestore
let configured = true
vi.mock('@/lib/server/firebase', () => ({ db: () => fs.db, firebaseConfigured: () => configured }))
const limit = vi.fn<(ip: string) => Promise<'ok' | 'wait' | 'limit'>>(async () => 'ok')
vi.mock('@/lib/server/ratelimit', () => ({ checkReviewRateLimit: (ip: string) => limit(ip) }))
let headerValues: Record<string, string> = {}
vi.mock('next/headers', () => ({ headers: async () => new Headers(headerValues) }))

const { submitReview } = await import('@/lib/server/actions/public')
const good = { name: 'Nino', rating: 5, text: 'The babka was still warm.', lang: 'en', elapsedMs: 8000, website: '' }
const saved = () => fs.writes.filter((w) => w.op === 'add')

beforeEach(() => {
  fs = fakeFirestore()
  configured = true
  headerValues = { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }
  limit.mockClear()
  limit.mockResolvedValue('ok')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('submitReview', () => {
  it('saves a valid review as pending (never published directly)', async () => {
    expect(await submitReview(good)).toEqual({ ok: true })
    expect(saved()).toHaveLength(1)
    expect(saved()[0].data).toMatchObject({ name: 'Nino', rating: 5, text: 'The babka was still warm.', lang: 'en', status: 'pending' })
  })
  it('ignores any status, id or extra fields sent by the visitor', async () => {
    await submitReview({ ...good, status: 'published', id: 'mine', createdAt: 'yesterday', isAdmin: true })
    const data = saved()[0].data!
    expect(data.status).toBe('pending')
    expect(Object.keys(data).sort()).toEqual(['createdAt', 'lang', 'name', 'rating', 'status', 'text'])
  })
  it('pretends to accept bots (hidden field filled, or filled in under 3 seconds) but saves nothing', async () => {
    expect(await submitReview({ ...good, website: 'http://spam.example' })).toEqual({ ok: true })
    expect(await submitReview({ ...good, elapsedMs: 1200 })).toEqual({ ok: true })
    expect(await submitReview({ ...good, elapsedMs: undefined })).toEqual({ ok: true })
    expect(await submitReview({ ...good, elapsedMs: '9000' })).toEqual({ ok: true })
    expect(saved()).toHaveLength(0)
    expect(limit).not.toHaveBeenCalled()
  })
  it('names the field that is wrong', async () => {
    expect(await submitReview({ ...good, name: 'N' })).toEqual({ ok: false, error: 'name' })
    expect(await submitReview({ ...good, rating: 0 })).toEqual({ ok: false, error: 'rating' })
    expect(await submitReview({ ...good, text: 'meh' })).toEqual({ ok: false, error: 'text' })
    expect(saved()).toHaveLength(0)
  })
  it('copes with garbage input', async () => {
    for (const input of [null, undefined, 'review', 42, []]) expect(await submitReview(input)).toEqual({ ok: true }) // treated as a bot
  })
  it('says reviews are unavailable when the database is not set up', async () => {
    configured = false
    expect(await submitReview(good)).toEqual({ ok: false, error: 'unavailable' })
  })
  it('rate-limits by the visitor’s first forwarded IP', async () => {
    await submitReview(good)
    expect(limit).toHaveBeenCalledWith('203.0.113.7')
    headerValues = { 'x-real-ip': '198.51.100.2' }
    await submitReview(good)
    expect(limit).toHaveBeenLastCalledWith('198.51.100.2')
    headerValues = {}
    await submitReview(good)
    expect(limit).toHaveBeenLastCalledWith('unknown')
  })
  it('passes on "wait" and "limit" without saving', async () => {
    limit.mockResolvedValueOnce('wait')
    expect(await submitReview(good)).toEqual({ ok: false, error: 'wait' })
    limit.mockResolvedValueOnce('limit')
    expect(await submitReview(good)).toEqual({ ok: false, error: 'limit' })
    expect(saved()).toHaveLength(0)
  })
  it('answers "generic" if saving fails', async () => {
    limit.mockRejectedValueOnce(new Error('Firestore down'))
    expect(await submitReview(good)).toEqual({ ok: false, error: 'generic' })
  })
  it('stores Georgian as the language unless English is given', async () => {
    await submitReview({ ...good, lang: 'fr' })
    expect(saved()[0].data!.lang).toBe('ka')
  })
})
