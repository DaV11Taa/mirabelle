'use client'
import { useEffect, useSyncExternalStore } from 'react'

type Theme = 'light' | 'dark'
const KEY = 'mirabelle:theme'
const THEME_COLORS: Record<Theme, string> = { light: '#661e24', dark: '#2b0e12' }

const readTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
const subscribe = (onChange: () => void) => {
  const mo = new MutationObserver(onChange)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => mo.disconnect()
}

export function ThemeToggle({ labels }: { labels: { toDark: string; toLight: string } }) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'light' as Theme)

  // Keep the browser UI color in sync with the theme chosen before hydration.
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  }, [theme])

  const toggle = () => {
    const root = document.documentElement
    const next: Theme = readTheme() === 'dark' ? 'light' : 'dark'
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('themeswap')
      setTimeout(() => root.classList.remove('themeswap'), 450)
    }
    root.dataset.theme = next
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  }

  const label = theme === 'dark' ? labels.toLight : labels.toDark
  return (
    <button type="button" className="theme" aria-label={label} title={label} onClick={toggle}>
      <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />
      </svg>
      <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  )
}
