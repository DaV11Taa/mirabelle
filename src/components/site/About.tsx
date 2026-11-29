import { siteDict } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import { Mark } from './MarkSprite'

/** "Our story" — only shown once the owner writes an About text in the admin page. */
export function About({ lang, text }: { lang: Lang; text: string }) {
  if (!text) return null
  return (
    <section className="about pad" id="about" aria-labelledby="about-h">
      <div className="craft rv">
        <Mark className="mk" />
        <div>
          <h2 id="about-h">{siteDict[lang].about.title}</h2>
          <p>{text}</p>
        </div>
      </div>
    </section>
  )
}
