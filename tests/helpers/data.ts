import seed from '@/data/seed.json'
import { computeStats } from '@/lib/reviews'
import { categorySchema, productSchema, settingsSchema, type PublicData, type Review } from '@/lib/schema'

/** The seed menu as the public page would receive it, optionally with reviews. */
export function seedData(reviews: Review[] = []): PublicData {
  return {
    site: settingsSchema.parse(seed.settings),
    categories: seed.categories.map((c) => categorySchema.parse(c)),
    products: seed.products.map((p) => productSchema.parse(p)),
    reviews,
    stats: computeStats(reviews),
    year: 2026,
  }
}

let n = 0
/** A published review; `daysAgo` sets createdAt relative to 1 Dec 2026. */
export function review(rating: number, daysAgo: number, extra: Partial<Review> = {}): Review {
  n++
  return {
    id: `r${n}`,
    name: `Guest ${n}`,
    rating,
    text: `Review number ${n}, ${rating} stars.`,
    lang: 'en',
    status: 'published',
    createdAt: new Date(Date.UTC(2026, 11, 1) - daysAgo * 86_400_000).toISOString(),
    ...extra,
  }
}
