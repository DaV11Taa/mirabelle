'use client'
import { getApps, initializeApp } from 'firebase/app'
import { getAuth, inMemoryPersistence, setPersistence, type Auth } from 'firebase/auth'

/* Browser Firebase is used only to sign in. The session then lives in an httpOnly cookie,
   and all data access happens on the server. */

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
}

export const clientFirebaseConfigured = () => Boolean(config.apiKey && config.authDomain && config.projectId)

let auth: Auth | null = null

export async function clientAuth(): Promise<Auth> {
  if (!auth) {
    const app = getApps()[0] ?? initializeApp(config)
    auth = getAuth(app)
    await setPersistence(auth, inMemoryPersistence)
  }
  return auth
}
