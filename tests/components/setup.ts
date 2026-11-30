import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

/* jsdom lacks a few browser APIs the components use. */

/** Media queries that should match, e.g. setMedia({ '(max-width: 700px)': true }). */
const media: Record<string, boolean> = {}
export const setMedia = (m: Record<string, boolean>) => Object.assign(media, m)

window.matchMedia = (query: string) =>
  ({
    matches: Boolean(media[query]),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  }) as MediaQueryList

Element.prototype.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: () => {} }) as unknown as Animation)
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo

afterEach(() => {
  cleanup()
  for (const k of Object.keys(media)) delete media[k]
  localStorage.clear()
})
