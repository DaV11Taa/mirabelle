import type { Lang } from './schema'

/** Public base URL: NEXT_PUBLIC_SITE_URL once the domain is bought, otherwise Vercel's production URL. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL
  if (explicit) return explicit.replace(/\/+$/, '')
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (vercel) return `https://${vercel}`
  return 'http://localhost:3000'
}

export const pagePath = (lang: Lang) => (lang === 'ka' ? '/' : '/en')
export const pageUrl = (lang: Lang) => `${siteUrl()}${lang === 'ka' ? '/' : '/en'}`

/** Search engines may index the site only when ALLOW_INDEXING=true (set it at launch). */
export const indexingAllowed = () => process.env.ALLOW_INDEXING === 'true'
