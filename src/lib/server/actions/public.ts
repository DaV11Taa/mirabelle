'use server'

import { FieldValue } from 'firebase-admin/firestore'
import { headers } from 'next/headers'
import { isLang, reviewInputSchema } from '../../schema'
import { db, firebaseConfigured } from '../firebase'
import { checkReviewRateLimit } from '../ratelimit'

export type SubmitReviewError = 'name' | 'rating' | 'text' | 'wait' | 'limit' | 'unavailable' | 'generic'
export type SubmitReviewResult = { ok: true } | { ok: false; error: SubmitReviewError }

/** A visitor's review. It is saved as "pending" and only appears once the owner approves it in the admin page. */
export async function submitReview(input: unknown): Promise<SubmitReviewResult> {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>

  // Bots: a filled hidden field, or a form completed in under 3 seconds. Pretend it worked.
  if (raw.website) return { ok: true }
  if (!(typeof raw.elapsedMs === 'number' && raw.elapsedMs >= 3000)) return { ok: true }

  const parsed = reviewInputSchema.safeParse(raw)
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0]
    return { ok: false, error: field === 'rating' ? 'rating' : field === 'text' ? 'text' : 'name' }
  }
  if (!firebaseConfigured()) return { ok: false, error: 'unavailable' }

  const h = await headers()
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  try {
    const limit = await checkReviewRateLimit(ip)
    if (limit !== 'ok') return { ok: false, error: limit }
    await db()
      .collection('reviews')
      .add({
        ...parsed.data,
        lang: isLang(raw.lang) ? raw.lang : 'ka',
        status: 'pending',
        createdAt: FieldValue.serverTimestamp(),
      })
    return { ok: true }
  } catch (error) {
    console.error('[mirabelle] submitReview failed', error)
    return { ok: false, error: 'generic' }
  }
}
