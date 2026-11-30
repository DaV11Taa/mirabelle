import { beforeEach, describe, expect, it, vi } from 'vitest'

/* POST /api/auth/session turns a fresh Firebase sign-in into a session cookie; DELETE signs out. */

let configured = true
const auth = { verifyIdToken: vi.fn(), createSessionCookie: vi.fn(), verifySessionCookie: vi.fn(), revokeRefreshTokens: vi.fn() }
vi.mock('@/lib/server/firebase', () => ({ firebaseConfigured: () => configured, adminAuth: async () => auth }))
const isAllowlisted = vi.fn<(uid: string) => Promise<boolean>>(async () => true)
vi.mock('@/lib/server/session', () => ({ isAllowlisted: (uid: string) => isAllowlisted(uid), SESSION_COOKIE: 'mb_session', SESSION_DAYS: 5 }))
const set = vi.fn()
const del = vi.fn()
let jar: Record<string, string> = {}
vi.mock('next/headers', () => ({ cookies: async () => ({ set, delete: del, get: (n: string) => (n in jar ? { value: jar[n] } : undefined) }) }))

const { POST, DELETE } = await import('@/app/api/auth/session/route')
const now = () => Math.floor(Date.now() / 1000)

function req(method: string, { origin = 'https://mirabelle.ge', host = 'mirabelle.ge', body = { idToken: 'token' } as unknown, forwardedHost = '' } = {}) {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (origin) headers.set('origin', origin)
  if (host) headers.set('host', host)
  if (forwardedHost) headers.set('x-forwarded-host', forwardedHost)
  return new Request('https://mirabelle.ge/api/auth/session', { method, headers, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined })
}
const call = async (r: Response) => ({ status: r.status, body: await r.json(), cache: r.headers.get('cache-control') })

beforeEach(() => {
  configured = true
  jar = {}
  vi.clearAllMocks()
  auth.verifyIdToken.mockResolvedValue({ uid: 'owner', auth_time: now() - 10 })
  auth.createSessionCookie.mockResolvedValue('session-cookie')
  isAllowlisted.mockResolvedValue(true)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('sign in (POST)', () => {
  it('sets a 5-day httpOnly, SameSite=Lax session cookie for an allowlisted admin', async () => {
    expect(await call(await POST(req('POST')))).toEqual({ status: 200, body: { ok: true }, cache: 'no-store' })
    expect(auth.verifyIdToken).toHaveBeenCalledWith('token', true)
    expect(set).toHaveBeenCalledWith('mb_session', 'session-cookie', expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 5 * 86400 }))
  })
  it.each([
    ['no Origin header', { origin: '' }],
    ['another website', { origin: 'https://evil.example' }],
    ['a look-alike host', { origin: 'https://mirabelle.ge.evil.example' }],
    ['a malformed Origin', { origin: 'not a url' }],
  ])('refuses requests from %s (CSRF)', async (_, opts) => {
    expect((await POST(req('POST', opts))).status).toBe(403)
    expect(auth.verifyIdToken).not.toHaveBeenCalled()
  })
  it('trusts the forwarded host behind Vercel’s proxy', async () => {
    expect((await POST(req('POST', { host: 'internal:3000', forwardedHost: 'mirabelle.ge' }))).status).toBe(200)
  })
  it('rejects a missing or malformed token', async () => {
    expect((await POST(req('POST', { body: {} }))).status).toBe(400)
    expect((await POST(req('POST', { body: { idToken: 42 } }))).status).toBe(400)
    expect((await POST(req('POST', { body: 'not json' }))).status).toBe(400)
  })
  it('refuses a sign-in older than 5 minutes (a leaked old token is useless)', async () => {
    auth.verifyIdToken.mockResolvedValue({ uid: 'owner', auth_time: now() - 6 * 60 })
    expect(await call(await POST(req('POST')))).toMatchObject({ status: 401, body: { error: 'stale' } })
    expect(set).not.toHaveBeenCalled()
  })
  it('refuses a valid Firebase user who is not on the admin list', async () => {
    isAllowlisted.mockResolvedValue(false)
    expect(await call(await POST(req('POST')))).toMatchObject({ status: 403, body: { error: 'not-admin' } })
    expect(set).not.toHaveBeenCalled()
  })
  it('refuses an invalid token and logs the reason without the token', async () => {
    auth.verifyIdToken.mockRejectedValue(Object.assign(new Error('bad'), { code: 'auth/argument-error' }))
    expect((await POST(req('POST', { body: { idToken: 'secret-token-value' } }))).status).toBe(401)
    const logged = JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls)
    expect(logged).toContain('auth/argument-error')
    expect(logged).not.toContain('secret-token-value')
  })
  it('answers 503 before Firebase is set up', async () => {
    configured = false
    expect((await POST(req('POST'))).status).toBe(503)
  })
})

describe('sign out (DELETE)', () => {
  it('removes the cookie and revokes the session everywhere', async () => {
    jar.mb_session = 'session-cookie'
    auth.verifySessionCookie.mockResolvedValue({ sub: 'owner' })
    expect((await DELETE(req('DELETE'))).status).toBe(200)
    expect(del).toHaveBeenCalledWith('mb_session')
    expect(auth.revokeRefreshTokens).toHaveBeenCalledWith('owner')
  })
  it('still signs out when the cookie is already invalid', async () => {
    jar.mb_session = 'expired'
    auth.verifySessionCookie.mockRejectedValue(new Error('expired'))
    expect((await DELETE(req('DELETE'))).status).toBe(200)
    expect(del).toHaveBeenCalled()
  })
  it('refuses cross-site sign-out requests', async () => {
    expect((await DELETE(req('DELETE', { origin: 'https://evil.example' }))).status).toBe(403)
    expect(del).not.toHaveBeenCalled()
  })
})
