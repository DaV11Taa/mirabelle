import { siteDict } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import { CallMenu } from './CallMenu'
import { LangSwitch } from './LangSwitch'
import { Mark } from './MarkSprite'
import { ThemeToggle } from './ThemeToggle'

export function Header({ lang, phone, phoneDisplay, whatsappUrl }: { lang: Lang; phone: string; phoneDisplay: string; whatsappUrl: string }) {
  const t = siteDict[lang]
  return (
    <header className="top">
      <a className="brand" href="#top" aria-label={t.brandAria} translate="no">
        <Mark />
        mirabelle
      </a>
      <div className="right">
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
          <ThemeToggle labels={t.theme} />
          <CallMenu phone={phone} phoneDisplay={phoneDisplay} whatsappUrl={whatsappUrl} labels={t.call} />
        </nav>
        <LangSwitch lang={lang} label={t.langs} />
      </div>
    </header>
  )
}
