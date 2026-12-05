import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/* Keeping several servers that share one database in sync: after an admin save, the other servers
   are told to drop their cached pages (src/lib/server/peers.ts, src/app/api/revalidate/route.ts). */

vi.mock('server-only', () => ({}))
let configured = true
const KEY = '-----FAKE KEY FOR TESTS-----'
vi.mock('@/lib/server/firebase', () => ({ firebaseConfigured: () => configured, readServiceAccount: () => ({ privateKey: KEY }) }))
const revalidateTag = vi.fn()
vi.mock('next/cache', () => ({ revalidateTag: (...a: unknown[]) => revalidateTag(...a) }))
vi.mock('@/lib/server/data', () => ({ SITE_TAG: 'site' }))

const { notifyPeers, peerUrls, sharedSecret, validPeerSecret, REVALIDATE_HEADER } = await import('@/lib/server/peers')
const { POST } = await import('@/app/api/revalidate/route')

const fetchMock = vi.fn<typeof fetch>()
beforeEach(() => {
  configured = true
  vi.clearAllMocks()
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockResolvedValue(new Response('{}', { status: 200 }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const post = (secret?: string) =>
  POST(new Request('https://mirabelle.ge/api/revalidate', { method: 'POST', headers: secret === undefined ? {} : { [REVALIDATE_HEADER]: secret } }))

describe('the shared secret', () => {
  it('is REVALIDATE_SECRET when set', () => {
    vi.stubEnv('REVALIDATE_SECRET', 'abc123')
    expect(sharedSecret()).toBe('abc123')
  })
  it('otherwise comes from the service-account key every server already has', () => {
    vi.stubEnv('REVALIDATE_SECRET', '')
    expect(sharedSecret()).toBe(createHmac('sha256', KEY).update('mirabelle/revalidate/v1').digest('hex'))
    expect(sharedSecret()).not.toContain(KEY)
  })
  it('is missing without either (then nothing is accepted)', () => {
    vi.stubEnv('REVALIDATE_SECRET', '')
    configured = false
    expect(sharedSecret()).toBeNull()
    expect(validPeerSecret('anything')).toBe(false)
  })
  it('must match exactly', () => {
    vi.stubEnv('REVALIDATE_SECRET', 'abc123')
    expect(validPeerSecret('abc123')).toBe(true)
    for (const bad of [null, '', 'abc12', 'abc1234', 'ABC123']) expect(validPeerSecret(bad)).toBe(false)
  })
})

describe('POST /api/revalidate', () => {
  beforeEach(() => vi.stubEnv('REVALIDATE_SECRET', 'abc123'))
  it('refuses requests without the right secret and touches nothing', async () => {
    for (const r of [await post(), await post('wrong')]) {
      expect(r.status).toBe(401)
      expect(await r.json()).toEqual({ ok: false })
    }
    expect(revalidateTag).not.toHaveBeenCalled()
  })
  it('drops the cached public pages at once for the right secret', async () => {
    const r = await post('abc123')
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(revalidateTag).toHaveBeenCalledWith('site', { expire: 0 })
  })
})

describe('notifying the other servers', () => {
  it('reads the peer list, ignoring junk, trailing slashes and this server itself', () => {
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'mirabelle-murex.vercel.app')
    vi.stubEnv('REVALIDATE_PEERS', ' https://mirabelle-murex.vercel.app/ , https://mirabelle.ge/, not a url, ftp://x.ge, http://localhost:3000')
    expect(peerUrls()).toEqual(['https://mirabelle.ge', 'http://localhost:3000'])
  })
  it('POSTs to each peer with the secret', async () => {
    vi.stubEnv('REVALIDATE_SECRET', 'abc123')
    vi.stubEnv('REVALIDATE_PEERS', 'https://a.example,https://b.example')
    await notifyPeers()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['https://a.example/api/revalidate', 'https://b.example/api/revalidate'])
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.method).toBe('POST')
      expect((init?.headers as Record<string, string>)[REVALIDATE_HEADER]).toBe('abc123')
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    }
  })
  it('does nothing without peers', async () => {
    vi.stubEnv('REVALIDATE_PEERS', '')
    await notifyPeers()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('never fails a save when a peer is down or refuses', async () => {
    vi.stubEnv('REVALIDATE_SECRET', 'abc123')
    vi.stubEnv('REVALIDATE_PEERS', 'https://down.example,https://refuses.example,https://ok.example')
    fetchMock.mockImplementation(async (url) => {
      if (String(url).includes('down')) throw new TypeError('fetch failed')
      return new Response('{}', { status: String(url).includes('refuses') ? 401 : 200 })
    })
    await expect(notifyPeers()).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(console.error).toHaveBeenCalledTimes(2)
  })
})
