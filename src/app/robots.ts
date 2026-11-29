import type { MetadataRoute } from 'next'
import { indexingAllowed, siteUrl } from '@/lib/site-url'

/* Crawling is allowed; until launch the pages themselves carry "noindex" (see ALLOW_INDEXING). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] }],
    ...(indexingAllowed() && { sitemap: `${siteUrl()}/sitemap.xml` }),
  }
}
