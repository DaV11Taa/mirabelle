/* One-time setup: copies the original menu, photos and business info into Firebase + Cloudinary.
 *
 *   npm run seed            # skips documents that already exist (safe to re-run)
 *   npm run seed -- --force # overwrites them with the seed values
 *
 * Needs .env.local with FIREBASE_SERVICE_ACCOUNT and the Cloudinary keys (see .env.example).
 * The original placeholder reviews are intentionally NOT imported. */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { setDefaultResultOrder } from 'node:dns'
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore, type DocumentReference } from 'firebase-admin/firestore'
import { signParams } from '../src/lib/cloudinary-sign'
import { categorySchema, productSchema, settingsSchema, type Product } from '../src/lib/schema'
import { slugify } from '../src/lib/slug'

// Prefer IPv4: on networks with broken IPv6, Google API calls otherwise stall for minutes.
setDefaultResultOrder('ipv4first')

const force = process.argv.includes('--force')
const root = path.resolve(import.meta.dirname, '..')

function need(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is missing. Copy .env.example to .env.local and fill it in (or run "vercel env pull").`)
  return value
}

async function uploadLocalImage(file: string, publicId: string) {
  const cloud = need('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME')
  const apiKey = need('CLOUDINARY_API_KEY')
  const secret = need('CLOUDINARY_API_SECRET')
  const timestamp = Math.floor(Date.now() / 1000)
  const params = { public_id: publicId, timestamp, overwrite: 'true' }
  const form = new FormData()
  form.append('file', new Blob([await readFile(file)]), path.basename(file))
  form.append('api_key', apiKey)
  form.append('timestamp', String(timestamp))
  form.append('public_id', publicId)
  form.append('overwrite', 'true')
  form.append('signature', signParams(params, secret))
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: form })
  if (!res.ok) throw new Error(`Cloudinary upload failed for ${file}: ${res.status} ${await res.text()}`)
  const body = (await res.json()) as { public_id: string; version: number; width: number; height: number }
  return { publicId: body.public_id, version: body.version, width: body.width, height: body.height }
}

async function main() {
  const raw = need('FIREBASE_SERVICE_ACCOUNT').trim()
  const sa = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'))
  initializeApp({ credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }) })
  const db = getFirestore()
  db.settings({ ignoreUndefinedProperties: true })

  const seed = JSON.parse(await readFile(path.join(root, 'src/data/seed.json'), 'utf8'))
  let written = 0
  let skipped = 0

  const write = async (ref: DocumentReference, data: Record<string, unknown>) => {
    if (!force && (await ref.get()).exists) {
      skipped++
      return false
    }
    await ref.set(data)
    written++
    return true
  }

  await write(db.doc('settings/site'), settingsSchema.parse(seed.settings))

  for (const c of seed.categories) {
    const { id, ...data } = categorySchema.parse(c)
    await write(db.doc(`categories/${id}`), data)
  }

  for (const p of seed.products) {
    const product: Product = productSchema.parse(p)
    const ref = db.doc(`products/${product.id}`)
    if (!force && (await ref.get()).exists) {
      skipped++
      continue
    }
    if (product.image?.publicId.startsWith('/')) {
      const file = path.join(root, 'public', product.image.publicId)
      const name = slugify(product.name.en || product.name.ka) || product.id
      process.stdout.write(`Uploading ${path.basename(file)} → mirabelle/products/${name} … `)
      product.image = await uploadLocalImage(file, `mirabelle/products/${name}`)
      console.log('done')
    }
    const { id, ...data } = product
    await ref.set(data)
    written++
    void id
  }

  console.log(`\nSeed finished: ${written} written, ${skipped} already existed${force ? '' : ' (use --force to overwrite)'}.`)
  console.log('Next: npm run add-admin -- owner@example.com')
}

// Network calls to Google can occasionally stall; never hang forever.
setTimeout(() => {
  console.error('\nNo response from Firebase/Cloudinary after 2 minutes. Check your internet connection and .env.local, then try again.')
  process.exit(1)
}, 120_000).unref()

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(`\n${error instanceof Error ? error.message : error}`)
    process.exit(1)
  })
