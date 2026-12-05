import 'server-only'
import { setDefaultResultOrder } from 'node:dns'
import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app'
import type { Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

/* Firebase Admin SDK, server only. Firestore rules deny all browser access, so this is the only way in. */

// On networks with broken IPv6, Google's login API calls stall for minutes when IPv6 is tried first
// (seen during development: every call >15 s; with IPv4 first ~0.3 s). Preferring IPv4 is harmless elsewhere.
setDefaultResultOrder('ipv4first')

/** DATA_SOURCE=seed runs the site from src/data/seed.json (demo / before Firebase is set up). */
export const usingSeedData = () => process.env.DATA_SOURCE === 'seed'
export const firebaseConfigured = () => Boolean(process.env.FIREBASE_SERVICE_ACCOUNT) && !usingSeedData()

export function readServiceAccount(): ServiceAccount {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim()
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set. See README → "Accounts".')
  // Accept the JSON as-is, or base64-encoded (handy for some hosting dashboards).
  const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
  const parsed = JSON.parse(json) as { project_id: string; client_email: string; private_key: string }
  return { projectId: parsed.project_id, clientEmail: parsed.client_email, privateKey: parsed.private_key }
}

let firestore: Firestore | null = null

function app(): App {
  return getApps()[0] ?? initializeApp({ credential: cert(readServiceAccount()) })
}

export function db(): Firestore {
  if (!firestore) {
    firestore = getFirestore(app())
    firestore.settings({ ignoreUndefinedProperties: true })
  }
  return firestore
}

/** Loaded only when needed (sign-in and admin checks), so the public pages never depend on the auth
 *  library and its dependencies: on Node 26 those failed to load and broke every server render. */
export async function adminAuth(): Promise<Auth> {
  const { getAuth } = await import('firebase-admin/auth')
  return getAuth(app())
}
