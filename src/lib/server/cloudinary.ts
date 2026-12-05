import 'server-only'
import { randomBytes } from 'node:crypto'
import { signParams } from '../cloudinary-sign'

export const PRODUCT_FOLDER = 'mirabelle/products'

export function cloudinaryEnv() {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  return cloud && apiKey && apiSecret ? { cloud, apiKey, apiSecret } : null
}

/** Signature for one direct browser upload. The public ID is fixed here, so the browser can't choose where files go. */
export function signUploadParams(nameHint: string) {
  const env = cloudinaryEnv()
  if (!env) return null
  const base = nameHint.replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'photo'
  const public_id = `${PRODUCT_FOLDER}/${base}-${randomBytes(4).toString('hex')}`
  const timestamp = Math.floor(Date.now() / 1000)
  const params = { public_id, timestamp, overwrite: 'false' }
  return {
    cloud: env.cloud,
    apiKey: env.apiKey,
    publicId: public_id,
    timestamp,
    overwrite: 'false',
    signature: signParams(params, env.apiSecret),
  }
}

/** Best-effort removal of a replaced or deleted product photo. Never throws. */
export async function destroyImage(publicId: string) {
  const env = cloudinaryEnv()
  if (!env || !publicId.startsWith(`${PRODUCT_FOLDER}/`)) return
  const timestamp = Math.floor(Date.now() / 1000)
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: env.apiKey,
    signature: signParams({ public_id: publicId, timestamp }, env.apiSecret),
  })
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${env.cloud}/image/destroy`, { method: 'POST', body, signal: AbortSignal.timeout(5000) })
    if (!res.ok) console.warn('[mirabelle] Cloudinary refused to delete old photo', publicId, res.status)
  } catch (error) {
    console.warn('[mirabelle] Could not delete old photo', publicId, error)
  }
}
