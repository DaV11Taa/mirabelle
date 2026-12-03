import 'server-only'
import { createHash } from 'node:crypto'
import { Timestamp } from 'firebase-admin/firestore'
import { db } from './firebase'

const MIN_GAP_MS = 60_000
const PER_DAY = 3

/** At most one public submission a minute and three a day per visitor, per purpose. Only a salted IP hash is stored. */
async function checkRateLimit(ip: string, purpose: 'review' | 'waitline'): Promise<'ok' | 'wait' | 'limit'> {
  const day = new Date().toISOString().slice(0, 10)
  const salt = process.env.IP_HASH_SALT || 'mirabelle'
  const id = createHash('sha256').update(`${purpose}|${ip}|${salt}|${day}`).digest('hex').slice(0, 40)
  const ref = db().collection('ratelimits').doc(id)
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const now = Date.now()
    const prev = snap.data() as { count: number; last: number } | undefined
    if (prev && now - prev.last < MIN_GAP_MS) return 'wait'
    if (prev && prev.count >= PER_DAY) return 'limit'
    // expireAt lets a Firestore TTL policy clean these up automatically (optional, see README).
    tx.set(ref, { count: (prev?.count ?? 0) + 1, last: now, expireAt: Timestamp.fromMillis(now + 2 * 86_400_000) })
    return 'ok'
  })
}

export const checkReviewRateLimit = (ip: string) => checkRateLimit(ip, 'review')
export const checkWaitlineRateLimit = (ip: string) => checkRateLimit(ip, 'waitline')
