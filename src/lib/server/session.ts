import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ADMIN_LANG_COOKIE } from '../i18n/admin'
import { isLang, type Lang } from '../schema'
import { adminAuth, db, firebaseConfigured } from './firebase'

export const SESSION_COOKIE = 'mb_session'
export const SESSION_DAYS = 5

export interface Admin {
  uid: string
  email: string
}

/** Being signed in is not enough: the user must also be on the allowlist (admins/{uid}). */
export async function isAllowlisted(uid: string) {
  return (await db().doc(`admins/${uid}`).get()).exists
}

/** The signed-in admin, or null. Verifies the session cookie (including revocation) on every call. */
export async function getAdmin(): Promise<Admin | null> {
  if (!firebaseConfigured()) return null
  const value = (await cookies()).get(SESSION_COOKIE)?.value
  if (!value) return null
  try {
    const decoded = await (await adminAuth()).verifySessionCookie(value, true)
    if (!(await isAllowlisted(decoded.uid))) return null
    return { uid: decoded.uid, email: decoded.email ?? '' }
  } catch {
    return null
  }
}

/** For Server Actions: every admin action starts with this. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin()
  if (!admin) throw new AdminAuthError()
  return admin
}

export class AdminAuthError extends Error {
  constructor() {
    super('Not signed in as an admin')
  }
}

export async function adminLang(): Promise<Lang> {
  const value = (await cookies()).get(ADMIN_LANG_COOKIE)?.value
  return isLang(value) ? value : 'en'
}

export type AdminContext = { state: 'setup'; lang: Lang } | { state: 'ok'; lang: Lang; admin: Admin }

/** For admin pages: redirects to the login page when not signed in. */
export async function adminContext(): Promise<AdminContext> {
  // Admin pages are always rendered per request. Without this, Next.js may pre-render them with the
  // cookies available, and checking the session (which reads the clock) is then rejected.
  await connection()
  const lang = await adminLang()
  if (!firebaseConfigured()) return { state: 'setup', lang }
  const admin = await getAdmin()
  if (!admin) redirect('/admin/login')
  return { state: 'ok', lang, admin }
}
