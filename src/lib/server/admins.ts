import 'server-only'
import { adminAuth, db } from './firebase'

export interface AdminRow {
  uid: string
  email: string
  /** False until the person has chosen a password with their link. */
  hasPassword: boolean
  lastSignIn: string | null
}

/** Everyone on the admin list, with their login details. */
export async function readAdmins(): Promise<AdminRow[]> {
  const auth = await adminAuth()
  const snap = await db().collection('admins').get()
  const rows = await Promise.all(
    snap.docs.map(async (d): Promise<AdminRow> => {
      const user = await auth.getUser(d.id).catch(() => null)
      return {
        uid: d.id,
        email: user?.email ?? String(d.data().email ?? ''),
        hasPassword: Boolean(user?.providerData.some((p) => p.providerId === 'password')),
        lastSignIn: user?.metadata.lastSignInTime ? new Date(user.metadata.lastSignInTime).toISOString() : null,
      }
    }),
  )
  return rows.sort((a, b) => a.email.localeCompare(b.email))
}
