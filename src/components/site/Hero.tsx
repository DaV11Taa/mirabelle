import Image from 'next/image'
import type { CSSProperties } from 'react'
import { siteDict, tpl } from '@/lib/i18n/site'
import type { DayHours, Lang } from '@/lib/schema'
import type { HeroDiscView } from '@/lib/view'
import { Mark } from './MarkSprite'
import { OpenStatus } from './OpenStatus'

export function Hero({ lang, discs, hours }: { lang: Lang; discs: HeroDiscView[]; hours: DayHours[] }) {
  const t = siteDict[lang]
  return (
    <section className="hero" aria-label={t.hero.aria}>
      <Mark className="mark" />
      <div className="discs">
        {discs.map((d, i) => (
          // Plain links: they work without JavaScript and the menu opens the item from the #hash.
          <a
            key={d.id}
            className="d"
            href={`#item-${d.id}`}
            aria-label={tpl(t.hero.discAria, { name: d.name })}
            style={
              {
                '--x': d.slot.x,
                '--y': d.slot.y,
                '--s': d.slot.s,
                '--x2': d.slot.x2,
                '--y2': d.slot.y2,
                '--s2': d.slot.s2,
                '--k': d.slot.k,
                '--i': i,
              } as CSSProperties
            }
          >
            <Image
              src={d.image.src}
              alt=""
              width={d.image.width}
              height={d.image.height}
              sizes={`(max-width: 1000px) ${d.slot.s2}vw, ${d.slot.s}vw`}
              style={{ objectPosition: d.image.focus }}
              fetchPriority={i === 0 ? 'high' : undefined}
              loading={i === 0 ? 'eager' : 'lazy'}
            />
          </a>
        ))}
      </div>
      <div className="hl">
        <p className="lede">{t.hero.lede}</p>
        <OpenStatus lang={lang} hours={hours} />
        <h1>
          <span className="wm" translate="no">
            mirabelle
          </span>
          <span className="sub">
            {/* "Artisan bakery" stays in English on the Georgian page too. */}
            <span lang="en" translate="no">
              {t.hero.sub1}
            </span>
            <span>{t.hero.sub2}</span>
          </span>
        </h1>
      </div>
    </section>
  )
}
