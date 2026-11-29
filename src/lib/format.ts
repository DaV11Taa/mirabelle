import { groupHours, isEveryDaySame, TZ } from './hours'
import { siteDict, tpl } from './i18n/site'
import type { DayHours, Lang, Localized } from './schema'

/* Formatting is done by hand rather than with Intl's Georgian locale: some browsers ship without
   Georgian locale data and would print "4.50" where the server printed "4,50", which breaks hydration.
   These functions give the same text on every server and browser. */

/** Text in the page language; English falls back to Georgian when it hasn't been written yet. */
export const pick = (value: Localized | undefined, lang: Lang) => (value ? value[lang] || value.ka || value.en : '')

/** 4.5 → "4.50" (en) / "4,50" (ka). */
export function formatDecimal(value: number, digits: number, lang: Lang): string {
  const fixed = value.toFixed(digits)
  return lang === 'ka' ? fixed.replace('.', ',') : fixed
}

export function formatPrice(price: number | null, lang: Lang): string {
  if (price === null) return ''
  // Non-breaking space: the amount and the ₾ sign never land on different lines.
  return `${formatDecimal(price, price % 1 ? 2 : 0, lang)} ₾`
}

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ka: ['იან.', 'თებ.', 'მარ.', 'აპრ.', 'მაი.', 'ივნ.', 'ივლ.', 'აგვ.', 'სექ.', 'ოქტ.', 'ნოე.', 'დეკ.'],
}

/** "28 Nov 2026" / "28 ნოე. 2026", in the bakery's time zone. ('en-US' digits are available everywhere.) */
export function formatDate(iso: string, lang: Lang): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric' })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  )
  return `${parts.day} ${MONTHS[lang][Number(parts.month) - 1]} ${parts.year}`
}

const range = (h: NonNullable<DayHours>) => `${h.open} – ${h.close}`

/** Human-readable opening hours, one line per run of identical days. */
export function hoursLines(hours: DayHours[], lang: Lang): string[] {
  const t = siteDict[lang]
  if (isEveryDaySame(hours)) return [tpl(t.hours.everyDay, { hours: range(hours[0]!) })]
  return groupHours(hours).map(({ from, to, hours: h }) => {
    const days = from === to ? t.days[from] : `${t.days[from]} – ${t.days[to]}`
    return `${days}: ${h ? range(h) : t.hours.closed}`
  })
}
