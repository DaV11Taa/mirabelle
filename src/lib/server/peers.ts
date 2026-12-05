import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { firebaseConfigured, readServiceAccount } from './firebase'

/* Several servers can share one Firestore (the Vercel site and a developer's laptop, for example).
   Each keeps its own cache of the public pages, and updateTag() only clears the cache of the server
   that made the change. After an admin save we therefore tell the other servers to drop theirs too,
   through their /api/revalidate route. The secret proves the request comes from one of our servers:
   REVALIDATE_SECRET if set, otherwise a value derived from the Firebase service-account key that
   every server sharing the database already has (so nothing new needs copying between them). */

export const REVALIDATE_HEADER = 'x-revalidate-secret'
const TIMEOUT_MS = 3000

/** Base URLs from REVALIDATE_PEERS (comma-separated), without this server's own address. */
export function peerUrls(): string[] {
  const own = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean)
  return (process.env.REVALIDATE_PEERS ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter((s) => {
      try {
        const url = new URL(s)
        return /^https?:$/.test(url.protocol) && !own.includes(url.host)
      } catch {
        return false
      }
    })
}

/** The secret all our servers share, or null when none is available. */
export function sharedSecret(): string | null {
  if (process.env.REVALIDATE_SECRET) return process.env.REVALIDATE_SECRET
  if (!firebaseConfigured()) return null
  try {
    return createHmac('sha256', readServiceAccount().privateKey!).update('mirabelle/revalidate/v1').digest('hex')
  } catch {
    return null
  }
}

/** Asks every peer to refresh its public pages. Never throws: a peer that is down must not fail a save. */
export async function notifyPeers(): Promise<void> {
  const peers = peerUrls()
  if (peers.length === 0) return
  const secret = sharedSecret()
  if (!secret) return
  await Promise.all(
    peers.map(async (base) => {
      try {
        const res = await fetch(`${base}/api/revalidate`, {
          method: 'POST',
          headers: { [REVALIDATE_HEADER]: secret },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: 'no-store',
        })
        if (!res.ok) console.error(`[mirabelle] ${base} refused the refresh (${res.status})`)
      } catch (error) {
        console.error(`[mirabelle] could not reach ${base} to refresh it`, error)
      }
    }),
  )
}

/** Constant-time comparison of the secret a peer sent with ours. */
export function validPeerSecret(sent: string | null): boolean {
  const secret = sharedSecret()
  if (!secret || !sent) return false
  const a = Buffer.from(sent)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}
