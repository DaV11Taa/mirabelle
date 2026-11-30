import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setMedia } from './setup'

const submitReview = vi.fn()
vi.mock('@/lib/server/actions/public', () => ({ submitReview: (x: unknown) => submitReview(x) }))
const { ReviewForm } = await import('@/components/site/ReviewForm')

beforeEach(() => {
  submitReview.mockReset()
  submitReview.mockResolvedValue({ ok: true })
  setMedia({ '(prefers-reduced-motion: reduce)': true }) // no animations in tests
})
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const toStep2 = (name = 'Nino') => {
  fill('Your name', name)
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
}
const alert = () => screen.getByRole('alert').textContent

describe('review form', () => {
  it('asks for a name first', () => {
    render(<ReviewForm lang="en" googleReviewUrl="" />)
    toStep2(' N ')
    expect(alert()).toBe('Please enter your name first.')
    toStep2('Nino')
    expect(screen.getByText('Hi Nino, how was your visit?')).toBeTruthy()
  })
  it('checks the rating and the text before sending', () => {
    render(<ReviewForm lang="en" googleReviewUrl="" />)
    toStep2()
    fireEvent.click(screen.getByRole('button', { name: 'Post review' }))
    expect(alert()).toBe('Please choose a star rating.')
    fireEvent.click(screen.getByLabelText(/^4 stars/))
    fill('Your review', 'ok')
    fireEvent.click(screen.getByRole('button', { name: 'Post review' }))
    expect(alert()).toBe('Please write 5 to 500 characters about your visit.')
    expect(submitReview).not.toHaveBeenCalled()
  })
  it('sends a tidy review with the time spent and the (empty) bot trap, then thanks the visitor', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    render(<ReviewForm lang="en" googleReviewUrl="" />)
    toStep2('  Nino   K. ')
    fireEvent.click(screen.getByLabelText(/^5 stars/))
    fill('Your review', 'Lovely croissants.')
    vi.advanceTimersByTime(5000)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Post review' })))
    expect(submitReview).toHaveBeenCalledWith({ name: 'Nino K.', rating: 5, text: 'Lovely croissants.', lang: 'en', website: '', elapsedMs: expect.any(Number) })
    expect(submitReview.mock.calls[0][0].elapsedMs).toBeGreaterThanOrEqual(5000)
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Thank you, Nino K.. Your review will appear after a quick check.'))
    expect(localStorage.getItem('mirabelle:reviewed')).toBe('true')
    vi.useRealTimers()
  })
  it.each([
    ['wait', 'Please wait a minute before posting again.'],
    ['limit', 'You have reached today’s limit. Please try again tomorrow.'],
    ['unavailable', 'Reviews can’t be sent right now. Please try again later.'],
    ['generic', 'Something went wrong. Please try again.'],
  ])('explains the server answer "%s"', async (error, message) => {
    submitReview.mockResolvedValue({ ok: false, error })
    render(<ReviewForm lang="en" googleReviewUrl="" />)
    toStep2()
    fireEvent.click(screen.getByLabelText(/^5 stars/))
    fill('Your review', 'Lovely croissants.')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Post review' })))
    expect(alert()).toBe(message)
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('goes back to the name step when the server rejects the name', async () => {
    submitReview.mockResolvedValue({ ok: false, error: 'name' })
    render(<ReviewForm lang="en" googleReviewUrl="" />)
    toStep2()
    fireEvent.click(screen.getByLabelText(/^5 stars/))
    fill('Your review', 'Lovely croissants.')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Post review' })))
    expect(screen.getByLabelText('Your name').closest('[hidden]')).toBeNull()
  })
  it('treats a network failure as "something went wrong"', async () => {
    submitReview.mockRejectedValue(new Error('offline'))
    render(<ReviewForm lang="en" googleReviewUrl="" />)
    toStep2()
    fireEvent.click(screen.getByLabelText(/^5 stars/))
    fill('Your review', 'Lovely croissants.')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Post review' })))
    expect(alert()).toBe('Something went wrong. Please try again.')
  })
  it('hides the bot trap from people and screen readers', () => {
    render(<ReviewForm lang="en" googleReviewUrl="" />)
    const trap = document.querySelector('input[name="website"]')!
    expect(trap.getAttribute('aria-hidden')).toBe('true')
    expect(trap.getAttribute('tabindex')).toBe('-1')
  })
  it('after a review, the same browser sees the Google link instead of the form', () => {
    localStorage.setItem('mirabelle:reviewed', 'true')
    render(<ReviewForm lang="en" googleReviewUrl="https://g.page/r/mirabelle/review" />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByRole('link', { name: 'Review us on Google' }).getAttribute('href')).toBe('https://g.page/r/mirabelle/review')
  })
  it('works in Georgian', () => {
    render(<ReviewForm lang="ka" googleReviewUrl="" />)
    expect(screen.getByRole('heading', { name: 'დატოვეთ შეფასება' })).toBeTruthy()
  })
})
