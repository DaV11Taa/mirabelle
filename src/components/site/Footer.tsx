import { siteDict } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import type { InfoView } from '@/lib/view'
import { Mark } from './MarkSprite'

export function Footer({ lang, info, year }: { lang: Lang; info: InfoView; year: number }) {
  const t = siteDict[lang]
  return (
    <footer className="foot">
      <div className="fgrid">
        <div className="fbrand">
          <a className="logo" href="#top" translate="no">
            <Mark />
            mirabelle
          </a>
          {info.tagline && <p>{info.tagline}</p>}
        </div>
        <nav aria-label={t.footer.explore}>
          <p className="fh">{t.footer.explore}</p>
          <ul>
            <li>
              <a href="#menu">{t.nav.menu}</a>
            </li>
            <li>
              <a href="#reviews">{t.nav.reviews}</a>
            </li>
            <li>
              <a href="#visit">{t.nav.visit}</a>
            </li>
            <li>
              <a href="#top">{t.footer.backToTop}</a>
            </li>
          </ul>
        </nav>
        <div>
          <p className="fh">{t.footer.visitUs}</p>
          <address>{info.address}</address>
          <p className="phone">
            <a href={`tel:${info.phone}`}>{info.phoneDisplay}</a>
          </p>
          <div className="hours">
            {info.hoursLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
        {info.social.length > 0 && (
          <div>
            <p className="fh">{t.footer.follow}</p>
            <ul>
              {info.social.map((s) => (
                <li key={s.label}>
                  <a href={s.url} target="_blank" rel="noopener me">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="fbottom">
        <span>
          © {year} {info.name}
        </span>
      </div>
    </footer>
  )
}

export function QuickBar({ lang, directionsUrl }: { lang: Lang; directionsUrl: string }) {
  const t = siteDict[lang]
  return (
    <nav className="bar" aria-label={t.bar.aria}>
      <a className="btn alt" href="#menu">
        {t.bar.menu}
      </a>
      <a className="btn alt" href="#visit">
        {t.bar.visit}
      </a>
      <a className="btn alt" href={directionsUrl} target="_blank" rel="noopener">
        {t.bar.directions}
      </a>
    </nav>
  )
}
