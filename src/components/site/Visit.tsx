import { siteDict, tpl } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import type { InfoView } from '@/lib/view'
import { Mark } from './MarkSprite'

export function Visit({ lang, info }: { lang: Lang; info: InfoView }) {
  const t = siteDict[lang]
  return (
    <section className="visit pad" id="visit" aria-labelledby="visit-h">
      <Mark className="vmark" />
      <div className="vgrid">
        <div className="vin rv">
          <h2 id="visit-h">{t.visit.title}</h2>
          <address>{info.address}</address>
          <div className="hours">
            {info.hoursLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <p className="phone">
            <a href={`tel:${info.phone}`}>{info.phoneDisplay}</a>
          </p>
          <p className="vlinks">
            <a href={`tel:${info.phone}`} aria-label={tpl(t.nav.callAria, { phone: info.phoneDisplay })}>
              {t.visit.call}
            </a>
            <a href={info.whatsappUrl} target="_blank" rel="noopener noreferrer">
              {t.call.whatsapp}
              <span className="vh"> {t.call.newTab}</span>
            </a>
            <a href={info.directionsUrl} target="_blank" rel="noopener">
              {t.visit.directions}
              <span className="vh"> {t.visit.newTab}</span>
            </a>
          </p>
        </div>
        <div className="map rv">
          {/* Loads only as the visitor scrolls near it. */}
          <iframe src={info.mapEmbedUrl} title={t.visit.mapTitle} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
        </div>
      </div>
    </section>
  )
}
