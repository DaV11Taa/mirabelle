'use server'

import { FieldValue } from 'firebase-admin/firestore'
import { updateTag } from 'next/cache'
import { z } from 'zod'
import {
  categorySchema,
  productInputSchema,
  productSchema,
  REVIEW_STATUSES,
  settingsSchema,
  type ActionResult,
  type Product,
  type ReviewStatus,
} from '../../schema'
import { uniqueSlug } from '../../slug'
import { destroyImage, signUploadParams } from '../cloudinary'
import { SITE_TAG } from '../data'
import { adminAuth, db } from '../firebase'
import { readCategories, readProducts } from '../records'
import { AdminAuthError, requireAdmin } from '../session'

/* Every admin change goes through these actions. Each one: checks the session, validates the input
   with the same schema the browser uses, writes to Firestore, and refreshes the public pages. */

type Result<T = null> = ActionResult<T>

async function guarded<T>(fn: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    await requireAdmin()
    return await fn()
  } catch (error) {
    if (error instanceof AdminAuthError) return { ok: false, error: 'auth' }
    console.error('[mirabelle] admin action failed', error)
    return { ok: false, error: 'failed' }
  }
}

const done = <T>(data: T): Result<T> => {
  updateTag(SITE_TAG)
  return { ok: true, data }
}

const firstIssue = (error: { issues: { path: PropertyKey[] }[] }) => String(error.issues[0]?.path.join('.') ?? 'form')

/* ---------- products ---------- */

/** The product as currently stored. The editor opens from this rather than from the list, which can
 *  be a moment behind right after a save — editing that copy would silently undo the previous save. */
export async function getProductForEdit(id: string): Promise<Result<Product>> {
  return guarded(async () => {
    const snap = await db().doc(`products/${id}`).get()
    if (!snap.exists) return { ok: false, error: 'not-found' }
    const parsed = productSchema.safeParse({ ...snap.data(), id: snap.id })
    return parsed.success ? { ok: true, data: parsed.data } : { ok: false, error: 'invalid' }
  })
}

export async function saveProduct(input: unknown): Promise<Result<{ id: string }>> {
  return guarded(async () => {
    const raw = { ...(input as Record<string, unknown>) }
    const products = await readProducts()
    const existing = typeof raw.id === 'string' ? products.find((p) => p.id === raw.id) : undefined

    if (!existing) {
      const name = raw.name as { ka?: string; en?: string } | undefined
      raw.id = uniqueSlug(name?.en || name?.ka || '', new Set(products.map((p) => p.id)))
      raw.order = Math.max(0, ...products.map((p) => p.order)) + 1
    } else {
      raw.order = existing.order
    }

    const parsed = productInputSchema.safeParse(raw)
    if (!parsed.success) return { ok: false, error: `invalid:${firstIssue(parsed.error)}` }
    const product = parsed.data

    const categories = await readCategories()
    if (!categories.some((c) => c.id === product.categoryId)) return { ok: false, error: 'invalid:categoryId' }
    if (product.pairId === product.id || (product.pairId && !products.some((p) => p.id === product.pairId))) product.pairId = null

    const batch = db().batch()
    const { id, ...data } = product
    batch.set(db().doc(`products/${id}`), { ...data, updatedAt: FieldValue.serverTimestamp() })
    // A hero circle holds one product: free the slot elsewhere.
    if (product.heroSlot !== null) {
      for (const other of products) {
        if (other.id !== id && other.heroSlot === product.heroSlot) batch.update(db().doc(`products/${other.id}`), { heroSlot: null })
      }
    }
    await batch.commit()

    const oldImage = existing?.image?.publicId
    if (oldImage && oldImage !== product.image?.publicId) await destroyImage(oldImage)
    return done({ id })
  })
}

export async function setProductFlag(id: string, field: 'available' | 'visible', value: boolean): Promise<Result> {
  return guarded(async () => {
    if (field !== 'available' && field !== 'visible') return { ok: false, error: 'invalid' }
    await db().doc(`products/${id}`).update({ [field]: Boolean(value), updatedAt: FieldValue.serverTimestamp() })
    return done(null)
  })
}

/** Swaps a product with its neighbour in the same category. */
export async function moveProduct(id: string, direction: -1 | 1): Promise<Result> {
  return guarded(async () => {
    const products = await readProducts()
    const current = products.find((p) => p.id === id)
    if (!current) return { ok: false, error: 'not-found' }
    const sameCategory = products.filter((p) => p.categoryId === current.categoryId)
    const neighbour = sameCategory[sameCategory.indexOf(current) + direction]
    if (!neighbour) return { ok: true, data: null }
    await swapOrder('products', current, neighbour, direction)
    return done(null)
  })
}

export async function deleteProduct(id: string): Promise<Result> {
  return guarded(async () => {
    const products = await readProducts()
    const product = products.find((p) => p.id === id)
    if (!product) return { ok: true, data: null }
    const batch = db().batch()
    batch.delete(db().doc(`products/${id}`))
    for (const p of products) if (p.pairId === id) batch.update(db().doc(`products/${p.id}`), { pairId: null })
    await batch.commit()
    if (product.image) await destroyImage(product.image.publicId)
    return done(null)
  })
}

/** A one-time signature for uploading one photo straight from the browser to Cloudinary. */
export async function signUpload(nameHint: string): Promise<Result<NonNullable<ReturnType<typeof signUploadParams>>>> {
  return guarded(async () => {
    const signed = signUploadParams(String(nameHint))
    return signed ? { ok: true, data: signed } : { ok: false, error: 'upload-not-configured' }
  })
}

/* ---------- categories ---------- */

export async function saveCategory(input: unknown): Promise<Result<{ id: string }>> {
  return guarded(async () => {
    const raw = { ...(input as Record<string, unknown>) }
    const categories = await readCategories()
    const existing = typeof raw.id === 'string' ? categories.find((c) => c.id === raw.id) : undefined
    if (!existing) {
      const name = raw.name as { ka?: string; en?: string } | undefined
      raw.id = uniqueSlug(name?.en || name?.ka || '', new Set(categories.map((c) => c.id)), 'category')
      raw.order = Math.max(0, ...categories.map((c) => c.order)) + 1
    } else {
      raw.order = existing.order
    }
    const parsed = categorySchema.safeParse(raw)
    if (!parsed.success) return { ok: false, error: `invalid:${firstIssue(parsed.error)}` }
    const { id, ...data } = parsed.data
    await db().doc(`categories/${id}`).set(data)
    return done({ id })
  })
}

export async function moveCategory(id: string, direction: -1 | 1): Promise<Result> {
  return guarded(async () => {
    const categories = await readCategories()
    const i = categories.findIndex((c) => c.id === id)
    const neighbour = categories[i + direction]
    if (i < 0 || !neighbour) return { ok: true, data: null }
    await swapOrder('categories', categories[i], neighbour, direction)
    return done(null)
  })
}

export async function deleteCategory(id: string): Promise<Result> {
  return guarded(async () => {
    const used = await db().collection('products').where('categoryId', '==', id).limit(1).get()
    if (!used.empty) return { ok: false, error: 'category-not-empty' }
    await db().doc(`categories/${id}`).delete()
    return done(null)
  })
}

/* ---------- reviews ---------- */

export async function setReviewStatus(id: string, status: ReviewStatus): Promise<Result> {
  return guarded(async () => {
    if (!REVIEW_STATUSES.includes(status)) return { ok: false, error: 'invalid' }
    await db().doc(`reviews/${id}`).update({ status, moderatedAt: FieldValue.serverTimestamp() })
    return done(null)
  })
}

export async function deleteReview(id: string): Promise<Result> {
  return guarded(async () => {
    await db().doc(`reviews/${id}`).delete()
    return done(null)
  })
}

/* ---------- business info ---------- */

export async function saveSettings(input: unknown): Promise<Result> {
  return guarded(async () => {
    const parsed = settingsSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: `invalid:${firstIssue(parsed.error)}` }
    await db().doc('settings/site').set({ ...parsed.data, updatedAt: FieldValue.serverTimestamp() })
    return done(null)
  })
}

/* ---------- admins ---------- */

/* New admins get a "set your password" link to pass on themselves (e.g. on WhatsApp),
   so adding someone never depends on Firebase's emails arriving. */

/** Runs an admin-list action as the signed-in admin; the public pages are unaffected, so no updateTag. */
async function asAdmin<T>(fn: (me: { uid: string }) => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await fn(await requireAdmin())
  } catch (error) {
    if (error instanceof AdminAuthError) return { ok: false, error: 'auth' }
    console.error('[mirabelle] admin-list action failed', error)
    return { ok: false, error: 'failed' }
  }
}

/** Creates the login if needed, puts it on the admin list, and returns a link to choose a password. */
export async function inviteAdmin(rawEmail: string): Promise<Result<{ email: string; link: string }>> {
  return asAdmin(async () => {
    const parsed = z.email().safeParse(String(rawEmail).trim().toLowerCase())
    if (!parsed.success) return { ok: false, error: 'invalid:email' }
    const email = parsed.data
    const auth = await adminAuth()
    const user = (await auth.getUserByEmail(email).catch(() => null)) ?? (await auth.createUser({ email }))
    await db().doc(`admins/${user.uid}`).set({ email, addedAt: FieldValue.serverTimestamp() })
    return { ok: true, data: { email, link: await auth.generatePasswordResetLink(email) } }
  })
}

/** A fresh "choose a password" link for an admin who lost theirs (or forgot their password). */
export async function adminPasswordLink(uid: string): Promise<Result<{ email: string; link: string }>> {
  return asAdmin(async () => {
    if (!(await db().doc(`admins/${uid}`).get()).exists) return { ok: false, error: 'not-found' }
    const auth = await adminAuth()
    const email = (await auth.getUser(uid)).email
    if (!email) return { ok: false, error: 'not-found' }
    return { ok: true, data: { email, link: await auth.generatePasswordResetLink(email) } }
  })
}

/** Removes someone's access and their login. You can't remove yourself or the last admin. */
export async function removeAdmin(uid: string): Promise<Result> {
  return asAdmin(async (me) => {
    if (uid === me.uid) return { ok: false, error: 'self' }
    const all = await db().collection('admins').get()
    if (all.size <= 1) return { ok: false, error: 'last' }
    const auth = await adminAuth()
    await db().doc(`admins/${uid}`).delete()
    await auth.revokeRefreshTokens(uid).catch(() => null)
    await auth.deleteUser(uid).catch(() => null)
    return { ok: true, data: null }
  })
}

export async function deleteWaitlineSignup(id: string): Promise<Result> {
  return asAdmin(async () => {
    if (!/^[\w-]{1,160}$/.test(id)) return { ok: false, error: 'invalid' }
    await db().doc(`waitline/${id}`).delete()
    return { ok: true, data: null }
  })
}

/* ---------- helpers ---------- */

/** Moves `a` to the other side of its neighbour `b` (direction -1 = up, 1 = down). */
async function swapOrder(collection: 'products' | 'categories', a: Pick<Product, 'id' | 'order'>, b: Pick<Product, 'id' | 'order'>, direction: -1 | 1) {
  const batch = db().batch()
  // Swap the two values; if they were equal, nudge `a` past `b` instead.
  const [newA, newB] = a.order === b.order ? [b.order + direction, b.order] : [b.order, a.order]
  batch.update(db().doc(`${collection}/${a.id}`), { order: newA })
  batch.update(db().doc(`${collection}/${b.id}`), { order: newB })
  await batch.commit()
}
