import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFirestore, type FakeFirestore } from '../helpers/fake-firestore'

vi.mock('server-only', () => ({}))
let fs: FakeFirestore
vi.mock('@/lib/server/firebase', () => ({ db: () => fs.db }))
const { checkReviewRateLimit } = await import('@/lib/server/ratelimit')

beforeEach(() => {
  fs = fakeFirestore()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})
const minutes = (n: number) => vi.advanceTimersByTime(n * 60_000)

describe('review rate limit', () => {
  it('allows one review a minute', async () => {
    expect(await checkReviewRateLimit('203.0.113.7')).toBe('ok')
    expect(await checkReviewRateLimit('203.0.113.7')).toBe('wait')
    minutes(1)
    expect(await checkReviewRateLimit('203.0.113.7')).toBe('ok')
  })
  it('allows three a day, then refuses until the next day', async () => {
    for (let i = 0; i < 3; i++) {
      expect(await checkReviewRateLimit('203.0.113.7')).toBe('ok')
      minutes(2)
    }
    expect(await checkReviewRateLimit('203.0.113.7')).toBe('limit')
    vi.setSystemTime(new Date('2026-12-02T09:00:00Z'))
    expect(await checkReviewRateLimit('203.0.113.7')).toBe('ok')
  })
  it('counts each visitor separately', async () => {
    expect(await checkReviewRateLimit('203.0.113.7')).toBe('ok')
    expect(await checkReviewRateLimit('198.51.100.2')).toBe('ok')
  })
  it('stores only a salted hash, never the IP, with an expiry for clean-up', async () => {
    vi.stubEnv('IP_HASH_SALT', 'pepper')
    await checkReviewRateLimit('203.0.113.7')
    const [path, data] = [...fs.store.entries()][0]
    expect(path).toMatch(/^ratelimits\/[0-9a-f]{40}$/)
    expect(JSON.stringify([path, data])).not.toContain('203.0.113.7')
    expect(data).toHaveProperty('expireAt')
  })
  it('uses a different record when the salt changes', async () => {
    vi.stubEnv('IP_HASH_SALT', 'one')
    await checkReviewRateLimit('203.0.113.7')
    vi.stubEnv('IP_HASH_SALT', 'two')
    expect(await checkReviewRateLimit('203.0.113.7')).toBe('ok')
    expect(fs.store.size).toBe(2)
  })
})
