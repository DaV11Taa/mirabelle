import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { computeStats } from '../reviews'
import type { PublicData } from '../schema'
import { usingSeedData } from './firebase'
import { readCategories, readProducts, readReviews, readSettings, seedCategories, seedProducts, seedSettings } from './records'

/** Tag on everything the public pages show. Admin saves call updateTag(SITE_TAG). */
export const SITE_TAG = 'site'

/** At most this many reviews are sent to the page (stats always count all of them). */
const REVIEWS_ON_PAGE = 200

/** Everything the public pages need, cached under SITE_TAG and refreshed every 15 minutes as a safety net.
 *  In development the cache lasts only seconds: the live site cannot tell a laptop that data changed. */
export async function getPublicData(): Promise<PublicData> {
  'use cache'
  cacheLife(process.env.NODE_ENV === 'development' ? 'seconds' : 'site')
  cacheTag(SITE_TAG)

  const year = new Date().getFullYear()

  if (usingSeedData()) {
    return {
      site: seedSettings(),
      categories: seedCategories(),
      products: seedProducts().filter((p) => p.visible),
      reviews: [],
      stats: computeStats([]),
      year,
    }
  }

  const [site, categories, products, reviews] = await Promise.all([
    readSettings(),
    readCategories(),
    readProducts(),
    readReviews('published'),
  ])
  const categoryIds = new Set(categories.map((c) => c.id))
  return {
    site,
    categories,
    products: products.filter((p) => p.visible && categoryIds.has(p.categoryId)),
    reviews: reviews.slice(0, REVIEWS_ON_PAGE),
    stats: computeStats(reviews),
    year,
  }
}
