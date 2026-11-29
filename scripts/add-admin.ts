/* Gives someone access to the admin page (or removes it).
 *
 *   npm run add-admin -- owner@example.com
 *   npm run add-admin -- owner@example.com --remove
 *
 * If the person has no Firebase account yet, one is created without a password.
 * The script prints a link to choose a password; send it to them yourself.
 * (Signed-in admins can do the same from the Admins tab in the admin page.) */

import { setDefaultResultOrder } from 'node:dns'
import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

// Prefer IPv4: on networks with broken IPv6, Google API calls otherwise stall for minutes.
setDefaultResultOrder('ipv4first')

async function main() {
  const email = process.argv.slice(2).find((a) => a.includes('@'))?.trim().toLowerCase()
  const remove = process.argv.includes('--remove')
  if (!email) throw new Error('Usage: npm run add-admin -- someone@example.com [--remove]')

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim()
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is missing. See .env.example.')
  const sa = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'))
  initializeApp({ credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }) })
  const auth = getAuth()
  const db = getFirestore()

  let user = await auth.getUserByEmail(email).catch(() => null)

  if (remove) {
    if (!user) return console.log(`No account for ${email}; nothing to remove.`)
    await db.doc(`admins/${user.uid}`).delete()
    await auth.revokeRefreshTokens(user.uid)
    return console.log(`${email} no longer has admin access (signed out everywhere).`)
  }

  let created = false
  if (!user) {
    user = await auth.createUser({ email })
    created = true
  }
  await db.doc(`admins/${user.uid}`).set({ email, addedAt: FieldValue.serverTimestamp() })
  console.log(`${email} can now use the admin page (uid ${user.uid})${created ? ' — new account, no password yet' : ''}.`)
  // Send this yourself (e.g. WhatsApp) rather than relying on Firebase's email; it expires after about an hour.
  console.log(`Link to choose a password:\n${await auth.generatePasswordResetLink(email)}`)
}

// Network calls to Google can occasionally stall; never hang forever.
setTimeout(() => {
  console.error('\nNo response from Firebase/Cloudinary after 2 minutes. Check your internet connection and .env.local, then try again.')
  process.exit(1)
}, 120_000).unref()

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
