import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site-url'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl()
  const languages = { en: `${base}/`, ka: `${base}/ka`, 'x-default': `${base}/` }
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1, alternates: { languages } },
    { url: `${base}/ka`, changeFrequency: 'weekly', priority: 1, alternates: { languages } },
  ]
}
