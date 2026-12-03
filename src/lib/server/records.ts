import 'server-only'
import type { DocumentSnapshot, Timestamp } from 'firebase-admin/firestore'
import {
  categorySchema,
  isLang,
  productSchema,
  REVIEW_STATUSES,
  settingsSchema,
  type Category,
  type Product,
  type Review,
  type SiteSettings,
  type WaitlineSignup,
  waitlineEmailSchema,
} from '../schema'
import { REVIEW_SORTS } from '../reviews'
import seed from '../../data/seed.json'
import { db } from './firebase'

/* Reading and normalising Firestore documents. Invalid documents are skipped (and logged)
   instead of breaking the page — e.g. if someone edits a document by hand in the console. */

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: unknown } }, value: unknown, label: string): T | null {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  console.warn(`[mirabelle] Skipping invalid ${label}:`, result.error)
  return null
}

export const seedSettings = () => settingsSchema.parse(seed.settings)
export const seedCategories = () => seed.categories.map((c) => categorySchema.parse(c))
export const seedProducts = () => seed.products.map((p) => productSchema.parse(p))

export async function readSettings(): Promise<SiteSettings> {
  const snap = await db().doc('settings/site').get()
  const parsed = snap.exists ? parse(settingsSchema, snap.data(), 'settings/site') : null
  // Before the first save from the admin page, fall back to the seed values.
  return parsed ?? seedSettings()
}

export async function readCategories(): Promise<Category[]> {
  const snap = await db().collection('categories').get()
  return snap.docs
    .map((d) => parse(categorySchema, { ...d.data(), id: d.id }, `categories/${d.id}`))
    .filter((c): c is Category => c !== null)
    .sort((a, b) => a.order - b.order)
}

export async function readProducts(): Promise<Product[]> {
  const snap = await db().collection('products').get()
  return snap.docs
    .map((d) => parse(productSchema, { ...d.data(), id: d.id }, `products/${d.id}`))
    .filter((p): p is Product => p !== null)
    .sort((a, b) => a.order - b.order)
}

export function toReview(d: DocumentSnapshot): Review | null {
  const v = d.data()
  if (!v) return null
  const created = v.createdAt as Timestamp | undefined
  const status = REVIEW_STATUSES.includes(v.status) ? v.status : 'pending'
  if (typeof v.name !== 'string' || typeof v.text !== 'string' || typeof v.rating !== 'number') return null
  return {
    id: d.id,
    name: v.name,
    rating: Math.min(5, Math.max(1, Math.round(v.rating))),
    text: v.text,
    lang: isLang(v.lang) ? v.lang : 'ka',
    status,
    createdAt: created?.toDate ? created.toDate().toISOString() : new Date(0).toISOString(),
  }
}

/** Reviews with one status, newest first. Only a single-field filter, so no composite index is needed. */
export async function readReviews(status: Review['status']): Promise<Review[]> {
  const snap = await db().collection('reviews').where('status', '==', status).get()
  return snap.docs
    .map(toReview)
    .filter((r): r is Review => r !== null)
    .sort(REVIEW_SORTS.recent)
}

export async function readWaitlineSignups(): Promise<WaitlineSignup[]> {
  const snap = await db().collection('waitline').orderBy('createdAt', 'desc').limit(500).get()
  return snap.docs
    .map((doc): WaitlineSignup | null => {
      const value = doc.data()
      const created = value.createdAt as Timestamp | undefined
      const email = waitlineEmailSchema.safeParse(value.email)
      if (!email.success) return null
      return {
        id: doc.id,
        email: email.data,
        lang: isLang(value.lang) ? value.lang : 'ka',
        createdAt: created?.toDate ? created.toDate().toISOString() : new Date(0).toISOString(),
      }
    })
    .filter((signup): signup is WaitlineSignup => signup !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
