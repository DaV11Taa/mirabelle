import { describe, expect, it } from 'vitest'
import { computeStats, newestWithRating } from '@/lib/reviews'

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
