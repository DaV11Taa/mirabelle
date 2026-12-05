import { revalidateTag } from 'next/cache'
import { SITE_TAG } from '@/lib/server/data'
import { REVALIDATE_HEADER, validPeerSecret } from '@/lib/server/peers'

/* Another of our servers saved a change to the shared database: drop this server's cached public
   pages so the next visitor sees it (see src/lib/server/peers.ts). */

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: Request) {
  if (!validPeerSecret(req.headers.get(REVALIDATE_HEADER))) return json({ ok: false }, 401)
  // expire: 0 — the next request renders fresh data instead of being served the old copy once more.
  revalidateTag(SITE_TAG, { expire: 0 })
  return json({ ok: true })
}
