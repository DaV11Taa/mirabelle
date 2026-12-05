import { beforeEach, describe, expect, it, vi } from 'vitest'
import seed from '@/data/seed.json'
import { fakeFirestore, type FakeFirestore } from '../helpers/fake-firestore'

/* The admin Server Actions against an in-memory Firestore. Auth, Cloudinary and Next's cache are faked. */

vi.mock('server-only', () => ({}))
const updateTag = vi.fn()
vi.mock('next/cache', () => ({ updateTag: (tag: string) => updateTag(tag) }))
vi.mock('@/lib/server/data', () => ({ SITE_TAG: 'site' }))
const after = vi.fn<(fn: () => unknown) => void>()
vi.mock('next/server', () => ({ after: (fn: () => unknown) => after(fn) }))
const notifyPeers = vi.fn<() => Promise<void>>(async () => {})
vi.mock('@/lib/server/peers', () => ({ notifyPeers: () => notifyPeers() }))

let fs: FakeFirestore
const auth = {
  getUserByEmail: vi.fn(),
  createUser: vi.fn(),
  getUser: vi.fn(),
  generatePasswordResetLink: vi.fn(async (email: string) => `https://mirabelle.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=x&email=${email}`),
  revokeRefreshTokens: vi.fn(async () => {}),
  deleteUser: vi.fn(async () => {}),
}
vi.mock('@/lib/server/firebase', () => ({ db: () => fs.db, adminAuth: async () => auth }))

class AdminAuthError extends Error {}
const requireAdmin = vi.fn()
vi.mock('@/lib/server/session', () => ({ AdminAuthError, requireAdmin: () => requireAdmin() }))

const destroyImage = vi.fn<(publicId: string) => Promise<void>>(async () => {})
const signUploadParams = vi.fn((hint: string) => ({ public_id: `mirabelle/products/${hint}-x`, timestamp: 1, signature: 's', api_key: 'k', cloud_name: 'c' }) as { public_id: string } | null)
vi.mock('@/lib/server/cloudinary', () => ({ destroyImage: (id: string) => destroyImage(id), signUploadParams: (h: string) => signUploadParams(h) }))

const actions = await import('@/lib/server/actions/admin')
const ME = { uid: 'owner', email: 'owner@example.com' }

function seedAll() {
  for (const c of seed.categories) fs.seed(`categories/${c.id}`, c)
  for (const p of seed.products) fs.seed(`products/${p.id}`, p)
}
const product = (id: string) => ({ ...seed.products.find((p) => p.id === id)!, id })
const stored = (path: string) => fs.get(path) as Record<string, unknown>
/** Runs what the action left for after the response (photo clean-up, telling other servers). */
const runAfter = async () => {
  for (const [fn] of after.mock.calls) await fn()
}

beforeEach(() => {
  fs = fakeFirestore()
  vi.clearAllMocks()
  requireAdmin.mockResolvedValue(ME)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('every admin action refuses visitors who are not signed in', () => {
  // Plausible arguments for each action; any new action is picked up automatically below.
  const args: Record<string, unknown[]> = {
    getProductForEdit: ['babka'],
    saveProduct: [product('babka')],
    setProductFlag: ['babka', 'available', false],
    moveProduct: ['babka', 1],
    deleteProduct: ['babka'],
    signUpload: ['babka'],
    saveCategory: [{ name: { ka: 'ახალი', en: 'New' } }],
    moveCategory: ['pastries', 1],
    deleteCategory: ['pastries'],
    setReviewStatus: ['r1', 'published'],
    deleteReview: ['r1'],
    saveSettings: [seed.settings],
    inviteAdmin: ['new@example.com'],
    adminPasswordLink: ['someone'],
    removeAdmin: ['someone'],
  }
  const exported = Object.entries(actions).filter(([, v]) => typeof v === 'function')

  it('has test arguments for every exported action', () => {
    expect(exported.map(([name]) => name).sort()).toEqual(Object.keys(args).sort())
  })
  it.each(exported)('%s → "auth", nothing written', async (name, fn) => {
    seedAll()
    fs.seed('reviews/r1', { name: 'A', text: 'B', rating: 5, status: 'pending' })
    fs.seed('admins/someone', { email: 'x@example.com' })
    requireAdmin.mockRejectedValue(new AdminAuthError())
    const result = await (fn as (...a: unknown[]) => Promise<unknown>)(...args[name])
    expect(result).toEqual({ ok: false, error: 'auth' })
    expect(fs.writes).toEqual([])
    expect(updateTag).not.toHaveBeenCalled()
    expect(destroyImage).not.toHaveBeenCalled()
    expect(auth.createUser).not.toHaveBeenCalled()
    expect(auth.deleteUser).not.toHaveBeenCalled()
  })
})

describe('products', () => {
  beforeEach(seedAll)

  it('creates a new product with a readable ID at the end of the list, and refreshes the site', async () => {
    const input = { ...product('babka'), id: undefined, name: { ka: 'ვაშლის ღვეზელი', en: 'Apple pie' }, image: null, heroSlot: null }
    const result = await actions.saveProduct(input)
    expect(result).toEqual({ ok: true, data: { id: 'apple-pie' } })
    const maxOrder = Math.max(...seed.products.map((p) => p.order))
    expect(stored('products/apple-pie')).toMatchObject({ order: maxOrder + 1, price: 7 })
    expect(stored('products/apple-pie')).not.toHaveProperty('id')
    expect(updateTag).toHaveBeenCalledWith('site')
    // …and the other servers sharing the database are told to refresh, after the response.
    expect(after).toHaveBeenCalledTimes(1)
    expect(notifyPeers).not.toHaveBeenCalled()
    await after.mock.calls[0][0]()
    expect(notifyPeers).toHaveBeenCalledTimes(1)
  })
  it('never overwrites another product when the name is taken', async () => {
    const result = await actions.saveProduct({ ...product('babka'), id: 'new', name: { ka: 'ბაბკა', en: 'Babka' }, heroSlot: null })
    expect(result).toEqual({ ok: true, data: { id: 'babka-2' } })
    expect(stored('products/babka')).toMatchObject({ order: product('babka').order })
  })
  it('keeps the stored position when editing (the list order is changed only with the arrows)', async () => {
    await actions.saveProduct({ ...product('babka'), order: 999, price: 8 })
    expect(stored('products/babka')).toMatchObject({ order: product('babka').order, price: 8 })
  })
  it('rejects invalid input with the field that is wrong', async () => {
    expect(await actions.saveProduct({ ...product('babka'), name: { ka: '', en: 'Babka' } })).toEqual({ ok: false, error: 'invalid:name.ka' })
    expect(await actions.saveProduct({ ...product('babka'), price: -5 })).toEqual({ ok: false, error: 'invalid:price' })
    expect(await actions.saveProduct({ ...product('babka'), alt: { ka: '', en: '' } })).toEqual({ ok: false, error: 'invalid:alt.ka' })
    expect(await actions.saveProduct({ ...product('babka'), categoryId: 'no-such-category' })).toEqual({ ok: false, error: 'invalid:categoryId' })
    expect(fs.writes).toEqual([])
    expect(updateTag).not.toHaveBeenCalled()
  })
  it('drops a pairing with itself or with a product that does not exist', async () => {
    await actions.saveProduct({ ...product('babka'), pairId: 'babka' })
    expect(stored('products/babka').pairId).toBeNull()
    await actions.saveProduct({ ...product('babka'), pairId: 'ghost' })
    expect(stored('products/babka').pairId).toBeNull()
    await actions.saveProduct({ ...product('babka'), pairId: 'croissant' })
    expect(stored('products/babka').pairId).toBe('croissant')
  })
  it('moves a hero circle to the new product and frees it on the old one', async () => {
    const holder = seed.products.find((p) => p.heroSlot === 1)!
    await actions.saveProduct({ ...product('croissant'), heroSlot: 1 })
    expect(stored('products/croissant').heroSlot).toBe(1)
    expect(stored(`products/${holder.id}`).heroSlot).toBeNull()
  })
  it('deletes the old photo from Cloudinary only when it was replaced', async () => {
    const babka = product('babka')
    await actions.saveProduct(babka)
    expect(destroyImage).not.toHaveBeenCalled()
    await actions.saveProduct({ ...babka, image: { publicId: 'mirabelle/products/babka-new', width: 900, height: 1125 } })
    // Not while the admin waits for the save: only after the response.
    expect(destroyImage).not.toHaveBeenCalled()
    await runAfter()
    expect(destroyImage).toHaveBeenCalledWith(babka.image!.publicId)
  })
  it('opens the editor from the stored copy', async () => {
    const result = await actions.getProductForEdit('babka')
    expect(result.ok && result.data.id).toBe('babka')
    expect(await actions.getProductForEdit('ghost')).toEqual({ ok: false, error: 'not-found' })
    fs.seed('products/broken', { name: 'x' })
    expect(await actions.getProductForEdit('broken')).toEqual({ ok: false, error: 'invalid' })
  })
  it('switches "available" and "visible", and nothing else', async () => {
    expect(await actions.setProductFlag('babka', 'available', false)).toEqual({ ok: true, data: null })
    expect(stored('products/babka').available).toBe(false)
    await actions.setProductFlag('babka', 'visible', false)
    expect(stored('products/babka').visible).toBe(false)
    expect(await actions.setProductFlag('babka', 'price' as never, false)).toEqual({ ok: false, error: 'invalid' })
    expect(await actions.setProductFlag('ghost', 'available', true)).toEqual({ ok: false, error: 'failed' })
  })
  it('moves a product within its category and stops at the ends', async () => {
    const sameCat = seed.products.filter((p) => p.categoryId === product('babka').categoryId).sort((a, b) => a.order - b.order)
    const [first, second] = sameCat
    await actions.moveProduct(first.id, 1)
    expect(stored(`products/${first.id}`).order).toBe(second.order)
    expect(stored(`products/${second.id}`).order).toBe(first.order)
    fs.writes.length = 0
    expect(await actions.moveProduct(sameCat.at(-1)!.id, 1)).toEqual({ ok: true, data: null })
    expect(fs.writes).toEqual([])
    expect(await actions.moveProduct('ghost', 1)).toEqual({ ok: false, error: 'not-found' })
  })
  it('moves past a neighbour even when both have the same position number', async () => {
    const [a, b] = seed.products.filter((p) => p.categoryId === product('babka').categoryId).sort((x, y) => x.order - y.order)
    fs.seed(`products/${b.id}`, { ...b, order: a.order })
    await actions.moveProduct(a.id, 1)
    expect(stored(`products/${a.id}`).order).toBeGreaterThan(stored(`products/${b.id}`).order as number)
  })
  it('deletes a product, unlinks pairings that pointed at it, and removes its photo', async () => {
    const pointing = seed.products.filter((p) => p.pairId === 'espresso').map((p) => p.id)
    expect(pointing.length).toBeGreaterThan(0)
    await actions.deleteProduct('espresso')
    expect(fs.get('products/espresso')).toBeUndefined()
    for (const id of pointing) expect(stored(`products/${id}`).pairId).toBeNull()
    expect(destroyImage).not.toHaveBeenCalled()
    await runAfter()
    expect(destroyImage).toHaveBeenCalledWith(product('espresso').image!.publicId)
    fs.writes.length = 0
    expect(await actions.deleteProduct('espresso')).toEqual({ ok: true, data: null })
    expect(fs.writes).toEqual([])
  })
  it('signs photo uploads, or says uploads are not set up', async () => {
    expect(await actions.signUpload('babka')).toMatchObject({ ok: true, data: { public_id: 'mirabelle/products/babka-x' } })
    signUploadParams.mockReturnValueOnce(null)
    expect(await actions.signUpload('babka')).toEqual({ ok: false, error: 'upload-not-configured' })
  })
})

describe('categories', () => {
  beforeEach(seedAll)
  it('creates, renames and refuses invalid names', async () => {
    expect(await actions.saveCategory({ name: { ka: 'ტკბილეული', en: 'Sweets' } })).toEqual({ ok: true, data: { id: 'sweets' } })
    expect(await actions.saveCategory({ name: { ka: '!', en: '' } })).toEqual({ ok: true, data: { id: 'category' } })
    const cat = seed.categories[0]
    await actions.saveCategory({ id: cat.id, name: { ka: 'ახალი', en: 'Renamed' }, order: 99 })
    expect(stored(`categories/${cat.id}`)).toMatchObject({ name: { en: 'Renamed' }, order: cat.order })
    expect(await actions.saveCategory({ name: { ka: '', en: 'No Georgian' } })).toEqual({ ok: false, error: 'invalid:name.ka' })
  })
  it('swaps neighbours and ignores moves past the ends', async () => {
    const [a, b] = [...seed.categories].sort((x, y) => x.order - y.order)
    await actions.moveCategory(a.id, 1)
    expect(stored(`categories/${a.id}`).order).toBe(b.order)
    fs.writes.length = 0
    expect(await actions.moveCategory(a.id, 1 as const)).toEqual({ ok: true, data: null })
    expect(await actions.moveCategory('ghost', -1)).toEqual({ ok: true, data: null })
  })
  it('refuses to delete a category that still has products', async () => {
    const used = seed.products[0].categoryId
    expect(await actions.deleteCategory(used)).toEqual({ ok: false, error: 'category-not-empty' })
    expect(fs.get(`categories/${used}`)).toBeDefined()
    fs.seed('categories/empty-one', { name: { ka: 'ცარიელი', en: 'Empty' }, order: 50 })
    expect(await actions.deleteCategory('empty-one')).toEqual({ ok: true, data: null })
    expect(fs.get('categories/empty-one')).toBeUndefined()
  })
})

describe('reviews', () => {
  beforeEach(() => fs.seed('reviews/r1', { name: 'Nino', text: 'Lovely', rating: 5, status: 'pending' }))
  it('publishes, hides and deletes', async () => {
    await actions.setReviewStatus('r1', 'published')
    expect(stored('reviews/r1')).toMatchObject({ status: 'published' })
    expect(stored('reviews/r1')).toHaveProperty('moderatedAt')
    await actions.setReviewStatus('r1', 'hidden')
    expect(stored('reviews/r1').status).toBe('hidden')
    await actions.deleteReview('r1')
    expect(fs.get('reviews/r1')).toBeUndefined()
    expect(updateTag).toHaveBeenCalledTimes(3)
  })
  it('refuses unknown statuses', async () => {
    expect(await actions.setReviewStatus('r1', 'featured' as never)).toEqual({ ok: false, error: 'invalid' })
    expect(stored('reviews/r1').status).toBe('pending')
  })
})

describe('business info', () => {
  it('saves valid info and refuses invalid info, naming the field', async () => {
    expect(await actions.saveSettings({ ...seed.settings, phoneDisplay: '555 12 34 56' })).toEqual({ ok: true, data: null })
    expect(stored('settings/site')).toMatchObject({ phoneDisplay: '555 12 34 56' })
    expect(await actions.saveSettings({ ...seed.settings, phone: 'call us' })).toEqual({ ok: false, error: 'invalid:phone' })
    expect(await actions.saveSettings({ ...seed.settings, mapsUrl: 'javascript:alert(1)' })).toEqual({ ok: false, error: 'invalid:mapsUrl' })
    expect(await actions.saveSettings(null)).toMatchObject({ ok: false })
  })
})

describe('admins', () => {
  beforeEach(() => {
    fs.seed(`admins/${ME.uid}`, { email: ME.email })
    fs.seed('admins/helper', { email: 'helper@example.com' })
  })
  it('invites a new person: creates the login, adds it to the list, returns a set-password link', async () => {
    auth.getUserByEmail.mockRejectedValue(new Error('not found'))
    auth.createUser.mockResolvedValue({ uid: 'new-uid' })
    const result = await actions.inviteAdmin('  New.Person@Example.com ')
    expect(result).toEqual({ ok: true, data: { email: 'new.person@example.com', link: expect.stringContaining('mode=resetPassword') } })
    expect(auth.createUser).toHaveBeenCalledWith({ email: 'new.person@example.com' })
    expect(stored('admins/new-uid')).toMatchObject({ email: 'new.person@example.com' })
    expect(updateTag).not.toHaveBeenCalled() // the public site is unaffected
  })
  it('reuses an existing login instead of creating a second one', async () => {
    auth.getUserByEmail.mockResolvedValue({ uid: 'existing' })
    await actions.inviteAdmin('someone@example.com')
    expect(auth.createUser).not.toHaveBeenCalled()
    expect(stored('admins/existing')).toBeDefined()
  })
  it('refuses something that is not an email address', async () => {
    for (const bad of ['', 'not-an-email', 'a@b', '<script>@x.ge']) {
      expect(await actions.inviteAdmin(bad), bad).toEqual({ ok: false, error: 'invalid:email' })
    }
    expect(fs.writes).toEqual([])
  })
  it('makes a new password link only for people on the admin list', async () => {
    auth.getUser.mockResolvedValue({ email: 'helper@example.com' })
    expect(await actions.adminPasswordLink('helper')).toMatchObject({ ok: true, data: { email: 'helper@example.com' } })
    expect(await actions.adminPasswordLink('stranger')).toEqual({ ok: false, error: 'not-found' })
  })
  it('cannot remove yourself', async () => {
    expect(await actions.removeAdmin(ME.uid)).toEqual({ ok: false, error: 'self' })
    expect(fs.get(`admins/${ME.uid}`)).toBeDefined()
  })
  it('cannot remove the last admin', async () => {
    fs.store.delete('admins/helper')
    requireAdmin.mockResolvedValue({ uid: 'someone-else', email: 'x@example.com' })
    expect(await actions.removeAdmin(ME.uid)).toEqual({ ok: false, error: 'last' })
  })
  it('removes another admin: list entry, sessions and login', async () => {
    expect(await actions.removeAdmin('helper')).toEqual({ ok: true, data: null })
    expect(fs.get('admins/helper')).toBeUndefined()
    expect(auth.revokeRefreshTokens).toHaveBeenCalledWith('helper')
    expect(auth.deleteUser).toHaveBeenCalledWith('helper')
  })
  it('reports unexpected failures without leaking details', async () => {
    auth.getUserByEmail.mockRejectedValue(new Error('nope'))
    auth.createUser.mockRejectedValue(new Error('Firebase is down: secret detail'))
    expect(await actions.inviteAdmin('new@example.com')).toEqual({ ok: false, error: 'failed' })
    expect(console.error).toHaveBeenCalled()
  })
})
