import { createHash } from 'node:crypto'

/** Cloudinary request signature: SHA-1 of the alphabetically sorted "key=value" pairs joined by "&", plus the API secret.
 *  `file`, `api_key`, `resource_type` and `cloud_name` are never signed. */
export function signParams(params: Record<string, string | number | undefined>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((k) => !['file', 'api_key', 'resource_type', 'cloud_name'].includes(k))
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
  return createHash('sha1').update(toSign + apiSecret).digest('hex')
}
