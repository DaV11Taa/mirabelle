import { cookies } from 'next/headers'
import { adminAuth, firebaseConfigured } from '@/lib/server/firebase'
import { isAllowlisted, SESSION_COOKIE, SESSION_DAYS } from '@/lib/server/session'

/* Turns a fresh Firebase sign-in into a 5-day httpOnly session cookie, and signs out. */

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** Only our own pages may call this (CSRF protection on top of the SameSite cookie). */
function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'origin' }, 403)
  if (!firebaseConfigured()) return json({ error: 'not-configured' }, 503)

  const body = (await req.json().catch(() => null)) as { idToken?: unknown } | null
  if (typeof body?.idToken !== 'string') return json({ error: 'bad-request' }, 400)

  try {
    const auth = await adminAuth()
    const decoded = await auth.verifyIdToken(body.idToken, true)
    // Only mint a session right after a real sign-in, so a leaked older token is useless.
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60) return json({ error: 'stale' }, 401)
    if (!(await isAllowlisted(decoded.uid))) return json({ error: 'not-admin' }, 403)

    const expiresIn = SESSION_DAYS * 24 * 60 * 60 * 1000
    const session = await auth.createSessionCookie(body.idToken, { expiresIn })
    ;(await cookies()).set(SESSION_COOKIE, session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: expiresIn / 1000,
    })
    return json({ ok: true })
  } catch (error) {
    // Logged (without the token) so a failing sign-in shows up in Vercel's runtime logs.
    const code = (error as { code?: string }).code
    console.error('[mirabelle] admin sign-in failed:', code ?? (error instanceof Error ? `${error.name}: ${error.message}` : String(error)))
    return json({ error: 'invalid' }, 401)
  }
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'origin' }, 403)
  const store = await cookies()
  const value = store.get(SESSION_COOKIE)?.value
  store.delete(SESSION_COOKIE)
  if (value && firebaseConfigured()) {
    try {
      const auth = await adminAuth()
      const decoded = await auth.verifySessionCookie(value)
      await auth.revokeRefreshTokens(decoded.sub)
    } catch {
      /* already invalid: nothing to revoke */
    }
  }
  return json({ ok: true })
}
