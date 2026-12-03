import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

/* Stand-in for Next's router integration: pushState/popstate update useSearchParams, as in the app. */
vi.mock('next/navigation', async () => {
  const React = await import('react')
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((l) => l())
  const push = window.history.pushState.bind(window.history)
  window.history.pushState = (...a: Parameters<History['pushState']>) => {
    push(...a)
    notify()
  }
  window.addEventListener('popstate', notify)
  return {
    useSearchParams: () =>
      new URLSearchParams(
        React.useSyncExternalStore(
          (cb) => (listeners.add(cb), () => listeners.delete(cb)),
          () => window.location.search,
        ),
      ),
  }
})
const { AdminTabs, isAdminTab, tabHref } = await import('@/components/admin/AdminTabs')

function Draft() {
  const [v, setV] = useState('')
  return <input aria-label="Opening note" value={v} onChange={(e) => setV(e.target.value)} />
}
const labels = { products: 'Products', reviews: 'Reviews', waitline: 'Waitline', info: 'Business info', admins: 'Admins' }
function setup(pending = 0) {
  render(
    <AdminTabs
      bar={<div>bar</div>}
      intro={<p>intro</p>}
      navLabel="Admin"
      labels={labels}
      pending={pending}
      waitlineCount={0}
      panels={{ products: <h1>Products</h1>, reviews: <h1>Reviews</h1>, waitline: <h1>Waitline</h1>, info: <><h1>Business info</h1><Draft /></>, admins: <h1>Admins</h1> }}
    />,
  )
}
const tab = (name: string) => screen.getByRole('link', { name: new RegExp(`^${name}`) })
const visibleHeading = () => screen.getAllByRole('heading').map((h) => h.textContent)

beforeEach(() => window.history.replaceState(null, '', '/admin'))

describe('admin tabs', () => {
  it('starts on Products, with only that panel shown', () => {
    setup()
    expect(visibleHeading()).toEqual(['Products'])
    expect(tab('Products').getAttribute('aria-current')).toBe('page')
  })
  it('opens the tab named in the address', () => {
    window.history.replaceState(null, '', '/admin?tab=info')
    setup()
    expect(visibleHeading()).toEqual(['Business info'])
  })
  it('falls back to Products for an unknown tab', () => {
    window.history.replaceState(null, '', '/admin?tab=secret')
    setup()
    expect(visibleHeading()).toEqual(['Products'])
  })
  it('switches on click without leaving the page, and updates the address', () => {
    setup()
    const spy = vi.spyOn(window.history, 'pushState')
    const click = fireEvent.click(tab('Reviews'))
    expect(click).toBe(false) // default navigation prevented
    expect(spy).toHaveBeenCalledWith(null, '', '/admin?tab=reviews')
    expect(window.location.search).toBe('?tab=reviews')
    expect(visibleHeading()).toEqual(['Reviews'])
    expect(tab('Reviews').getAttribute('aria-current')).toBe('page')
    expect(tab('Products').getAttribute('aria-current')).toBeNull()
  })
  it('does not add a history entry when the current tab is clicked again', () => {
    setup()
    const spy = vi.spyOn(window.history, 'pushState')
    fireEvent.click(tab('Products'))
    expect(spy).not.toHaveBeenCalled()
  })
  it('keeps unsaved typing when switching away and back', () => {
    window.history.replaceState(null, '', '/admin?tab=info')
    setup()
    fireEvent.change(screen.getByLabelText('Opening note'), { target: { value: 'Closed on 1 January' } })
    fireEvent.click(tab('Admins'))
    fireEvent.click(tab('Business info'))
    expect((screen.getByLabelText('Opening note') as HTMLInputElement).value).toBe('Closed on 1 January')
  })
  it('lets Ctrl/Cmd/Shift-click and middle-click open a new browser tab', () => {
    setup()
    for (const opts of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      expect(fireEvent.click(tab('Reviews'), opts)).toBe(true) // not prevented
    }
    expect(visibleHeading()).toEqual(['Products'])
  })
  it('follows the browser’s Back button', async () => {
    setup()
    fireEvent.click(tab('Reviews'))
    fireEvent.click(tab('Admins'))
    await act(async () => {
      window.history.back()
      await new Promise((r) => window.addEventListener('popstate', r, { once: true }))
    })
    expect(visibleHeading()).toEqual(['Reviews'])
  })
  it('shows the number of waiting reviews on the Reviews tab, only when there are some', () => {
    setup(3)
    expect(tab('Reviews').querySelector('.count')!.textContent).toBe('3')
    document.body.innerHTML = ''
    setup(0)
    expect(tab('Reviews').querySelector('.count')).toBeNull()
  })
  it('real links underneath, so every tab can be opened or shared directly', () => {
    setup()
    expect(tab('Products').getAttribute('href')).toBe('/admin')
    expect(tab('Admins').getAttribute('href')).toBe('/admin?tab=admins')
    expect(tabHref('info')).toBe('/admin?tab=info')
    expect(isAdminTab('reviews')).toBe(true)
    expect(isAdminTab('settings')).toBe(false)
    expect(isAdminTab(null)).toBe(false)
  })
})
