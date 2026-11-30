import { afterEach, describe, expect, it, vi } from 'vitest'
import { HERO_SLOTS } from '@/lib/hero-slots'
import { absoluteImageUrl, imageSrc, isLocalImage, shareImageUrl } from '@/lib/images'
import imageLoader from '@/lib/image-loader'
import { indexingAllowed, pagePath, pageUrl, siteUrl } from '@/lib/site-url'

afterEach(() => vi.unstubAllEnvs())

describe('site URL', () => {
  it('prefers the real domain, without a trailing slash', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://mirabelle.ge//')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'mirabelle.vercel.app')
    expect(siteUrl()).toBe('https://mirabelle.ge')
  })
  it('falls back to Vercel’s address, then localhost', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'mirabelle.vercel.app')
    expect(siteUrl()).toBe('https://mirabelle.vercel.app')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', '')
    expect(siteUrl()).toBe('http://localhost:3000')
  })
  it('puts English at / and Georgian at /ka', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://mirabelle.ge')
    expect(pagePath('en')).toBe('/')
    expect(pagePath('ka')).toBe('/ka')
    expect(pageUrl('ka')).toBe('https://mirabelle.ge/ka')
  })
  it('allows indexing only with ALLOW_INDEXING=true exactly', () => {
    for (const v of ['', '1', 'TRUE', 'yes']) {
      vi.stubEnv('ALLOW_INDEXING', v)
      expect(indexingAllowed(), v).toBe(false)
    }
    vi.stubEnv('ALLOW_INDEXING', 'true')
    expect(indexingAllowed()).toBe(true)
  })
})

describe('images', () => {
  const cloud = { publicId: 'mirabelle/products/babka-1a2b', width: 900, height: 1125, version: 17 }
  const local = { publicId: '/seed/babka.jpg', width: 900, height: 600 }
  it('tells local demo photos from Cloudinary ones', () => {
    expect(isLocalImage(local)).toBe(true)
    expect(isLocalImage(cloud)).toBe(false)
  })
  it('adds the Cloudinary version so a replaced photo is never served from an old cache', () => {
    expect(imageSrc(cloud)).toBe('v17/mirabelle/products/babka-1a2b')
    expect(imageSrc({ ...cloud, version: undefined })).toBe('mirabelle/products/babka-1a2b')
    expect(imageSrc(local)).toBe('/seed/babka.jpg')
  })
  it('builds a 1200×630 share image and a large structured-data image', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'demo')
    expect(shareImageUrl(cloud, 'https://x.ge')).toBe('https://res.cloudinary.com/demo/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/v17/mirabelle/products/babka-1a2b')
    expect(absoluteImageUrl(cloud, 'https://x.ge')).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_1200/v17/mirabelle/products/babka-1a2b')
    expect(shareImageUrl(local, 'https://x.ge')).toBe('https://x.ge/seed/babka.jpg')
    expect(absoluteImageUrl(local, 'https://x.ge')).toBe('https://x.ge/seed/babka.jpg')
  })
  it('lets next/image ask for a specific quality', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'demo')
    expect(imageLoader({ src: 'v1/a', width: 320, quality: 60 })).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_60,c_limit,w_320/v1/a')
  })
})

describe('hero slots', () => {
  it('has four circles that fit on the screen', () => {
    expect(Object.keys(HERO_SLOTS)).toEqual(['1', '2', '3', '4'])
    for (const s of Object.values(HERO_SLOTS)) {
      for (const v of [s.x, s.y, s.x2, s.y2]) expect(v).toBeGreaterThanOrEqual(0)
      expect(s.x + s.s).toBeLessThanOrEqual(100)
      expect(s.x2 + s.s2).toBeLessThanOrEqual(100)
      expect(s.k).toBeGreaterThan(0)
    }
  })
})
