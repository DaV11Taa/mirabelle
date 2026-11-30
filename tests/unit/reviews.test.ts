import { describe, expect, it } from 'vitest'
import { computeStats, isReviewSort, newestWithRating, REVIEW_SORTS } from '@/lib/reviews'

const r = (id: string, rating: number, createdAt: string) => ({ id, rating, createdAt })

describe('newestWithRating (clicking a rating bar)', () => {
  const reviews = [
    r('a', 5, '2026-01-01T10:00:00Z'),
    r('b', 1, '2026-03-01T10:00:00Z'),
    r('c', 5, '2026-05-01T10:00:00Z'),
    r('d', 5, '2026-02-01T10:00:00Z'),
    r('e', 5, '2026-06-01T10:00:00Z'),
    r('f', 5, '2026-04-01T10:00:00Z'),
    r('g', 4, '2026-07-01T10:00:00Z'),
  ]

  it('returns only that rating, newest first, at most four', () => {
    expect(newestWithRating(reviews, 5).map((x) => x.id)).toEqual(['e', 'c', 'f', 'd'])
  })

  it('returns fewer when there are fewer, and none for an unused rating', () => {
    expect(newestWithRating(reviews, 1).map((x) => x.id)).toEqual(['b'])
    expect(newestWithRating(reviews, 2)).toEqual([])
  })

  it('does not reorder the input', () => {
    const before = reviews.map((x) => x.id)
    newestWithRating(reviews, 5)
    expect(reviews.map((x) => x.id)).toEqual(before)
  })

  it('agrees with the counts shown on the bars', () => {
    const { dist } = computeStats(reviews)
    expect(dist).toEqual([5, 1, 0, 0, 1])
  })
})

describe('review sorting', () => {
  const list = [
    r('old5', 5, '2026-01-01T00:00:00Z'),
    r('new1', 1, '2026-09-01T00:00:00Z'),
    r('mid5', 5, '2026-05-01T00:00:00Z'),
    r('mid3', 3, '2026-05-01T00:00:00Z'),
  ]
  const ids = (sort: keyof typeof REVIEW_SORTS) => [...list].sort(REVIEW_SORTS[sort]).map((x) => x.id)
  it('most recent first, ties broken by id so the order is stable', () => {
    expect(ids('recent')).toEqual(['new1', 'mid5', 'mid3', 'old5'])
  })
  it('highest and lowest rated, newest first within a rating', () => {
    expect(ids('high')).toEqual(['mid5', 'old5', 'mid3', 'new1'])
    expect(ids('low')).toEqual(['new1', 'mid3', 'mid5', 'old5'])
  })
  it('recognises only the three sort names', () => {
    expect(['recent', 'high', 'low'].every(isReviewSort)).toBe(true)
    expect(isReviewSort('oldest')).toBe(false)
    expect(isReviewSort('')).toBe(false)
  })
})

describe('computeStats', () => {
  it('averages and counts per star, 5 first', () => {
    expect(computeStats([{ rating: 5 }, { rating: 4 }, { rating: 4 }, { rating: 1 }])).toEqual({ total: 4, avg: 3.5, dist: [1, 2, 0, 0, 1] })
  })
  it('is all zeros with no reviews', () => {
    expect(computeStats([])).toEqual({ total: 0, avg: 0, dist: [0, 0, 0, 0, 0] })
  })
})
