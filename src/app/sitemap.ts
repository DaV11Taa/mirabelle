import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site-url'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl()
  const languages = { ka: `${base}/`, en: `${base}/en`, 'x-default': `${base}/` }
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1, alternates: { languages } },
    { url: `${base}/en`, changeFrequency: 'weekly', priority: 0.8, alternates: { languages } },
  ]
}
