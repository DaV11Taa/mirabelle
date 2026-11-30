import type { Review, ReviewStats } from './schema'

export type ReviewSort = 'recent' | 'high' | 'low'
export const isReviewSort = (v: string): v is ReviewSort => v === 'recent' || v === 'high' || v === 'low'

type Sortable = Pick<Review, 'createdAt' | 'id' | 'rating'>

const byRecent = (a: Sortable, b: Sortable) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)

export const REVIEW_SORTS: Record<ReviewSort, (a: Sortable, b: Sortable) => number> = {
  recent: byRecent,
  high: (a, b) => b.rating - a.rating || byRecent(a, b),
  low: (a, b) => a.rating - b.rating || byRecent(a, b),
}

export function computeStats(reviews: Pick<Review, 'rating'>[]): ReviewStats {
  const dist: ReviewStats['dist'] = [0, 0, 0, 0, 0]
  let sum = 0
  for (const r of reviews) {
    dist[5 - r.rating] += 1
    sum += r.rating
  }
  return { total: reviews.length, avg: reviews.length ? sum / reviews.length : 0, dist }
}

/** The newest `limit` reviews with exactly this star rating (used when a rating bar is clicked). */
export function newestWithRating<T extends Sortable>(reviews: readonly T[], rating: number, limit = 4): T[] {
  return reviews.filter((r) => r.rating === rating).sort(byRecent).slice(0, limit)
}
