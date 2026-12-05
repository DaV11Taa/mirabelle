import { formatDate, formatPrice, hoursLines, pick } from './format'
import { HERO_SLOTS, type HeroSlot } from './hero-slots'
import { siteDict, tpl } from './i18n/site'
import { imageSrc } from './images'
import type { DayHours, Lang, Product, PublicData, ReviewStats } from './schema'

/* Turns stored data into display-ready, single-language values. Prices, dates and hours are
   formatted here on the server so the browser hydrates exactly the same text. */

export interface ImageView {
  src: string
  width: number
  height: number
  alt: string
  /** CSS object-position, e.g. "55% 65%" */
  focus: string
}

export interface FactRow {
  label: string
  value: string
  /** Set when the value is another menu item the visitor can jump to. */
  pairId?: string
}

export interface MenuItemView {
  id: string
  name: string
  catId: string
  price: string
  soldOut: boolean
  badge: string
  desc: string
  facts: FactRow[]
  image: ImageView | null
}

export interface HeroDiscView {
  id: string
  name: string
  image: ImageView
  slot: HeroSlot
}

export interface ReviewView {
  id: string
  name: string
  rating: number
  text: string
  createdAt: string
  date: string
}

export interface InfoView {
  name: string
  tagline: string
  about: string
  address: string
  phone: string
  phoneDisplay: string
  whatsappUrl: string
  hours: DayHours[]
  hoursLines: string[]
  directionsUrl: string
  mapEmbedUrl: string
  googleReviewUrl: string
  social: { label: string; url: string }[]
}

export interface PageView {
  lang: Lang
  menu: { cats: { id: string; label: string }[]; items: MenuItemView[] }
  hero: HeroDiscView[]
  reviews: ReviewView[]
  stats: ReviewStats
  info: InfoView
  year: number
}

const imageView = (p: Product, lang: Lang): ImageView | null =>
  p.image
    ? {
        src: imageSrc(p.image),
        width: p.image.width,
        height: p.image.height,
        alt: pick(p.alt, lang),
        focus: `${p.focus.x}% ${p.focus.y}%`,
      }
    : null

/** wa.me wants the number in international format with digits only (no +, spaces or dashes). */
export const whatsappUrl = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`

export function directionsUrl(data: PublicData): string {
  const s = data.site
  if (s.mapsUrl) return s.mapsUrl
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name}, ${s.street.en || s.street.ka}, ${s.city.en || s.city.ka}`)}`
}

export function buildView(data: PublicData, lang: Lang): PageView {
  const t = siteDict[lang]
  const s = data.site
  const byId = new Map(data.products.map((p) => [p.id, p]))

  const items: MenuItemView[] = data.products.map((p) => {
    const pair = p.pairId ? byId.get(p.pairId) : undefined
    const facts: FactRow[] = [
      { label: t.menu.facts.taste, value: pick(p.notes, lang) },
      pair
        ? { label: t.menu.facts.pairs, value: pick(pair.name, lang), pairId: pair.id }
        : { label: t.menu.facts.pairs, value: pick(p.pairNote, lang) },
      { label: t.menu.facts.serves, value: pick(p.unit, lang) },
      { label: t.menu.facts.size, value: pick(p.size, lang) },
      { label: t.menu.facts.ingredients, value: pick(p.ingredients, lang) },
      { label: t.menu.facts.contains, value: p.allergens.map((a) => t.allergens[a]).join(', ') },
    ].filter((f) => f.value)
    return {
      id: p.id,
      name: pick(p.name, lang),
      catId: p.categoryId,
      price: formatPrice(p.price, lang),
      soldOut: !p.available,
      badge: p.badge ? t.badges[p.badge] : '',
      desc: pick(p.desc, lang),
      facts,
      image: imageView(p, lang),
    }
  })

  const usedCats = new Set(data.products.map((p) => p.categoryId))
  const cats = data.categories.filter((c) => usedCats.has(c.id)).map((c) => ({ id: c.id, label: pick(c.name, lang) }))

  const hero: HeroDiscView[] = data.products
    .filter((p): p is Product & { heroSlot: 1 | 2 | 3 | 4 } => p.heroSlot !== null && p.image !== null)
    .sort((a, b) => a.heroSlot - b.heroSlot)
    .map((p) => ({ id: p.id, name: pick(p.name, lang), image: imageView(p, lang)!, slot: HERO_SLOTS[p.heroSlot] }))

  const street = pick(s.street, lang)
  const city = pick(s.city, lang)
  const address = lang === 'en' ? `${street}, ${city}, Georgia` : `${street}, ${city}`
  const mapQuery = `${s.name}, ${s.street.en || s.street.ka}, ${s.city.en || s.city.ka}, Georgia`
  const social = (
    [
      ['Instagram', s.social.instagram],
      ['Facebook', s.social.facebook],
      ['TikTok', s.social.tiktok],
    ] as const
  )
    .filter(([, url]) => url)
    .map(([label, url]) => ({ label, url }))

  return {
    lang,
    menu: { cats, items },
    hero,
    reviews: data.reviews.map((r) => ({
      id: r.id,
      name: r.name,
      rating: r.rating,
      text: r.text,
      createdAt: r.createdAt,
      date: formatDate(r.createdAt, lang),
    })),
    stats: data.stats,
    info: {
      name: s.name,
      tagline: pick(s.tagline, lang),
      about: pick(s.about, lang),
      address,
      phone: s.phone,
      phoneDisplay: s.phoneDisplay.replace(/ /g, ' '), // never break a phone number across lines
      whatsappUrl: whatsappUrl(s.whatsapp || s.phone),
      hours: s.hours,
      hoursLines: hoursLines(s.hours, lang),
      directionsUrl: directionsUrl(data),
      mapEmbedUrl: `https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&hl=${lang}&output=embed`,
      googleReviewUrl: s.googleReviewUrl,
      social,
    },
    year: data.year,
  }
}

export const countLabel = (n: number, lang: Lang) =>
  n === 1 ? siteDict[lang].reviews.countOne : tpl(siteDict[lang].reviews.count, { n })
