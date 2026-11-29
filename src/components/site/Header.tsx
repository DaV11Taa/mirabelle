import { siteDict, tpl } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import { Mark } from './MarkSprite'
import { ThemeToggle } from './ThemeToggle'

export function Header({ lang, phone, phoneDisplay }: { lang: Lang; phone: string; phoneDisplay: string }) {
  const t = siteDict[lang]
  return (
    <header className="top">
      <a className="brand" href="#top" aria-label={t.brandAria} translate="no">
        <Mark />
        mirabelle
      </a>
      <nav aria-label={t.nav.aria}>
        <a className="lk" href="#menu">
          {t.nav.menu}
        </a>
        <a className="lk" href="#reviews">
          {t.nav.reviews}
        </a>
        <a className="lk" href="#visit">
          {t.nav.visit}
        </a>
        <a className="lang" href={t.langSwitch.href} hrefLang={t.langSwitch.hreflang} lang={t.langSwitch.hreflang} aria-label={t.langSwitch.aria}>
          {t.langSwitch.label}
        </a>
        <ThemeToggle labels={t.theme} />
        <a className="tel" href={`tel:${phone}`} aria-label={tpl(t.nav.callAria, { phone: phoneDisplay })}>
          {t.nav.call}
        </a>
      </nav>
    </header>
  )
}
