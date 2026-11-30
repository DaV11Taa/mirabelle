import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFirestore, type FakeFirestore } from '../helpers/fake-firestore'

vi.mock('server-only', () => ({}))
let fs: FakeFirestore
let configured = true
const verifySessionCookie = vi.fn()
vi.mock('@/lib/server/firebase', () => ({ db: () => fs.db, firebaseConfigured: () => configured, adminAuth: async () => ({ verifySessionCookie }) }))
let jar: Record<string, string> = {}
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (n: string) => (n in jar ? { name: n, value: jar[n] } : undefined) }) }))
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT ${url}`)
})
vi.mock('next/navigation', () => ({ redirect: (u: string) => redirect(u) }))
vi.mock('next/server', () => ({ connection: async () => {} }))

const { adminContext, adminLang, AdminAuthError, getAdmin, requireAdmin, SESSION_COOKIE } = await import('@/lib/server/session')

beforeEach(() => {
  fs = fakeFirestore()
  configured = true
  jar = {}
  verifySessionCookie.mockReset()
  verifySessionCookie.mockResolvedValue({ uid: 'owner', email: 'owner@example.com' })
  fs.seed('admins/owner', { email: 'owner@example.com' })
})

describe('getAdmin', () => {
  it('accepts a valid, unrevoked session cookie for someone on the allowlist', async () => {
    jar[SESSION_COOKIE] = 'cookie'
    expect(await getAdmin()).toEqual({ uid: 'owner', email: 'owner@example.com' })
    expect(verifySessionCookie).toHaveBeenCalledWith('cookie', true) // true = also check revocation
  })
  it('refuses without a cookie, without setup, or with an invalid cookie', async () => {
    expect(await getAdmin()).toBeNull()
    jar[SESSION_COOKIE] = 'cookie'
    configured = false
    expect(await getAdmin()).toBeNull()
    configured = true
    verifySessionCookie.mockRejectedValueOnce(Object.assign(new Error('revoked'), { code: 'auth/session-cookie-revoked' }))
    expect(await getAdmin()).toBeNull()
  })
  it('refuses a signed-in user who is not (or no longer) on the allowlist', async () => {
    jar[SESSION_COOKIE] = 'cookie'
    fs.store.delete('admins/owner')
    expect(await getAdmin()).toBeNull()
  })
  it('requireAdmin throws for server actions', async () => {
    await expect(requireAdmin()).rejects.toBeInstanceOf(AdminAuthError)
  })
})

describe('admin language and page access', () => {
  it('is English unless Georgian was chosen', async () => {
    expect(await adminLang()).toBe('en')
    jar.mb_admin_lang = 'ka'
    expect(await adminLang()).toBe('ka')
    jar.mb_admin_lang = 'de'
    expect(await adminLang()).toBe('en')
  })
  it('sends visitors who are not signed in to the login page', async () => {
    await expect(adminContext()).rejects.toThrow('REDIRECT /admin/login')
  })
  it('shows "setup needed" before Firebase is connected', async () => {
    configured = false
    expect(await adminContext()).toEqual({ state: 'setup', lang: 'en' })
  })
  it('lets the admin in', async () => {
    jar[SESSION_COOKIE] = 'cookie'
    expect(await adminContext()).toEqual({ state: 'ok', lang: 'en', admin: { uid: 'owner', email: 'owner@example.com' } })
  })
})
