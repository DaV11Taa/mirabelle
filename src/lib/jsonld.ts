import { pick } from './format'
import { groupHours } from './hours'
import { absoluteImageUrl } from './images'
import type { Lang, PublicData } from './schema'
import { directionsUrl } from './view'

/* schema.org structured data for the bakery. Built on the server so every crawler sees it.
   No aggregateRating: Google ignores ratings a business publishes about itself. */

const SCHEMA_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function buildJsonLd(data: PublicData, lang: Lang, urls: { site: string; page: string }) {
  const s = data.site
  const bakeryId = `${urls.site}/#bakery`
  const images = data.products.filter((p) => p.image).slice(0, 6).map((p) => absoluteImageUrl(p.image!, urls.site))

  const openingHoursSpecification = groupHours(s.hours)
    .filter((g) => g.hours !== null)
    .map((g) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: SCHEMA_DAYS.slice(g.from, g.to + 1),
      opens: g.hours!.open,
      closes: g.hours!.close,
    }))

  const sections = data.categories
    .map((c) => ({
      '@type': 'MenuSection',
      name: pick(c.name, lang),
      hasMenuItem: data.products
        .filter((p) => p.categoryId === c.id)
        .map((p) => ({
          '@type': 'MenuItem',
          name: pick(p.name, lang),
          ...(pick(p.desc, lang) && { description: pick(p.desc, lang) }),
          ...(p.image && { image: absoluteImageUrl(p.image, urls.site) }),
          ...(p.price !== null && {
            offers: {
              '@type': 'Offer',
              price: p.price.toFixed(2),
              priceCurrency: 'GEL',
              availability: p.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            },
          }),
        })),
    }))
    .filter((section) => section.hasMenuItem.length > 0)

  const sameAs = [s.social.instagram, s.social.facebook, s.social.tiktok].filter(Boolean)

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${urls.site}/#website`,
        url: urls.page,
        name: s.name,
        inLanguage: lang,
        publisher: { '@id': bakeryId },
      },
      {
        '@type': 'Bakery',
        '@id': bakeryId,
        name: s.name,
        url: urls.page,
        ...(pick(s.tagline, lang) && { description: pick(s.tagline, lang) }),
        ...(images.length && { image: images }),
        logo: `${urls.site}/apple-icon.png`,
        telephone: s.phone,
        address: {
          '@type': 'PostalAddress',
          streetAddress: pick(s.street, lang),
          addressLocality: pick(s.city, lang),
          ...(s.postalCode && { postalCode: s.postalCode }),
          addressCountry: 'GE',
        },
        ...(s.geo && { geo: { '@type': 'GeoCoordinates', latitude: s.geo.lat, longitude: s.geo.lng } }),
        ...(openingHoursSpecification.length && { openingHoursSpecification }),
        priceRange: '₾',
        currenciesAccepted: 'GEL',
        servesCuisine: lang === 'ka' ? ['საცხობი', 'ქართული', 'ყავა'] : ['Bakery', 'Georgian', 'Coffee'],
        hasMap: directionsUrl(data),
        ...(sameAs.length && { sameAs }),
        ...(sections.length && { hasMenu: { '@type': 'Menu', hasMenuSection: sections } }),
      },
    ],
  }
}

/** JSON for a <script type="application/ld+json">: escapes "<" so data can never close the tag. */
export const serializeJsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
