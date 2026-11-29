import type { Lang } from '@/lib/schema'

const LANGS: { lang: Lang; label: string; href: string }[] = [
  { lang: 'ka', label: 'GEO', href: '/ka' },
  { lang: 'en', label: 'ENG', href: '/' },
]

/** GEO | ENG pill, its own island right of the main header bar. Plain links: each language is its own page. */
export function LangSwitch({ lang, label }: { lang: Lang; label: string }) {
  return (
    <nav className="langs" aria-label={label}>
      {LANGS.map((l) => (
        <a key={l.lang} href={l.href} hrefLang={l.lang} lang={l.lang} aria-current={l.lang === lang ? 'page' : undefined}>
          {l.label}
        </a>
      ))}
    </nav>
  )
}
