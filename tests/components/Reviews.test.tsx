import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Reviews } from '@/components/site/Reviews'
import { computeStats } from '@/lib/reviews'
import { buildView } from '@/lib/view'
import { review, seedData } from '../helpers/data'
import { setMedia } from './setup'

/** 5★ ×6 (newest = 0 days ago), 4★ ×2, 2★ ×1, no 3★ or 1★. */
const reviews = [
  review(5, 10), review(5, 0), review(5, 3), review(5, 30), review(5, 1), review(5, 20),
  review(4, 2), review(4, 40),
  review(2, 5),
]
function setup(list = reviews, lang: 'en' | 'ka' = 'en') {
  const v = buildView(seedData(list), lang)
  render(<Reviews lang={lang} reviews={v.reviews} stats={computeStats(list)} />)
}
const cards = () => within(document.querySelector('#rl') as HTMLElement).queryAllByRole('listitem')
const cardStars = () => cards().map((li) => li.querySelector('.st')?.getAttribute('aria-label'))
const bar = (n: number) => screen.getByRole('button', { name: new RegExp(`newest ${n}-star`) })

describe('summary', () => {
  it('shows the average, the count and a bar per star with percentages', () => {
    setup()
    expect(document.querySelector('.sum b')!.textContent).toBe('4.4')
    expect(screen.getByText('9 reviews')).toBeTruthy()
    const pcts = [...document.querySelectorAll('.dist button > span:last-child')].map((s) => s.textContent)
    expect(pcts).toEqual(['67%', '22%', '0%', '11%', '0%'])
  })
  it('uses a decimal comma in Georgian', () => {
    setup(reviews, 'ka')
    expect(document.querySelector('.sum b')!.textContent).toBe('4,4')
  })
  it('always shows the thank-you note', () => {
    setup()
    expect(screen.getByText('We always appreciate your honest feedback.')).toBeTruthy()
  })
  it('with no reviews: a dash, an invitation, the note, and no pager', () => {
    setup([])
    expect(document.querySelector('.rtop')!.classList.contains('none')).toBe(true)
    expect(screen.getByText('No reviews yet. Be the first to share your visit.')).toBeTruthy()
    expect(screen.getByText('We always appreciate your honest feedback.')).toBeTruthy()
    expect(document.querySelector('.pager')).toBeNull()
  })
})

describe('clicking a rating bar', () => {
  it('shows only the 4 newest reviews with that rating', () => {
    setup()
    fireEvent.click(bar(5))
    expect(cardStars()).toEqual(Array(4).fill('5 out of 5 stars'))
    expect(cards().map((li) => li.querySelector('time')!.getAttribute('dateTime'))).toEqual(
      reviews.filter((r) => r.rating === 5).map((r) => r.createdAt).sort().reverse().slice(0, 4),
    )
  })
  it('shows fewer when there are fewer', () => {
    setup()
    fireEvent.click(bar(2))
    expect(cardStars()).toEqual(['2 out of 5 stars'])
  })
  it('marks the pressed bar, hides the pager and swaps the sort menu for "Show all reviews"', () => {
    setup()
    expect(document.querySelector('.pager')).not.toBeNull()
    fireEvent.click(bar(4))
    expect(bar(4).getAttribute('aria-pressed')).toBe('true')
    expect(bar(5).getAttribute('aria-pressed')).toBe('false')
    expect(document.querySelector('.pager')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByRole('button', { name: /Show all reviews/ })).toBeTruthy()
    expect(screen.getByText('Showing the newest 4-star reviews')).toBeTruthy() // announced to screen readers
  })
  it('clears when the same bar is clicked again, or with "Show all reviews"', () => {
    setup()
    fireEvent.click(bar(5))
    fireEvent.click(bar(5))
    expect(cards()).toHaveLength(4)
    expect(new Set(cardStars()).size).toBeGreaterThan(1)
    expect(screen.getByRole('combobox')).toBeTruthy()
    fireEvent.click(bar(2))
    fireEvent.click(screen.getByRole('button', { name: /Show all reviews/ }))
    expect(cards()).toHaveLength(4)
    expect(document.querySelector('.pager')).not.toBeNull()
  })
  it('switches straight from one rating to another', () => {
    setup()
    fireEvent.click(bar(5))
    fireEvent.click(bar(4))
    expect(cardStars()).toEqual(['4 out of 5 stars', '4 out of 5 stars'])
  })
  it('disables bars with no reviews', () => {
    setup()
    expect((bar(3) as HTMLButtonElement).disabled).toBe(true)
    expect((bar(1) as HTMLButtonElement).disabled).toBe(true)
    expect((bar(5) as HTMLButtonElement).disabled).toBe(false)
  })
})

describe('sorting and pages', () => {
  it('shows 4 per page on desktop, newest first, and pages through all of them', () => {
    setup()
    expect(screen.getByText('Page 1 of 3')).toBeTruthy()
    expect(cards()[0].querySelector('time')!.getAttribute('dateTime')).toBe(reviews[1].createdAt)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Page 3 of 3')).toBeTruthy()
    expect(cards()).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Next' })) // already on the last page
    expect(screen.getByText('Page 3 of 3')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Next' }).getAttribute('aria-disabled')).toBe('true')
  })
  it('shows 3 per page on phones', () => {
    setMedia({ '(max-width: 700px)': true })
    setup()
    expect(cards()).toHaveLength(3)
    expect(screen.getByText('Page 1 of 3')).toBeTruthy()
  })
  it('sorts by highest and lowest rating, and returns to page 1', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'low' } })
    expect(screen.getByText('Page 1 of 3')).toBeTruthy()
    expect(cardStars()[0]).toBe('2 out of 5 stars')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'high' } })
    expect(cardStars()[0]).toBe('5 out of 5 stars')
  })
  it('ignores an unknown sort value', () => {
    setup()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'oldest' } })
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('recent')
  })
  it('shows names and texts as plain text, never as HTML', () => {
    setup([review(5, 0, { name: '<img src=x onerror=alert(1)>', text: '<b>bold</b> claim' })])
    expect(document.querySelector('#rl img')).toBeNull()
    expect(screen.getByText('<b>bold</b> claim')).toBeTruthy()
  })
})
