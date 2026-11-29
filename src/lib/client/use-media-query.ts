'use client'
import { useSyncExternalStore } from 'react'

/** Live media-query match. Renders `serverValue` during SSR/hydration, then the real value. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', onChange)
      return () => m.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  )
}

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
