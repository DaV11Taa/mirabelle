import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { About } from '@/components/site/About'
import { Footer, QuickBar } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { Hero } from '@/components/site/Hero'
import { Menu } from '@/components/site/Menu'
import { PageEffects } from '@/components/site/PageEffects'
import { ReviewForm } from '@/components/site/ReviewForm'
import { Reviews } from '@/components/site/Reviews'
import { Visit } from '@/components/site/Visit'
import { Waitline } from '@/components/site/Waitline'
import { hoursLines, pick } from '@/lib/format'
import { siteDict, tpl } from '@/lib/i18n/site'
import { isLocalImage, shareImageUrl } from '@/lib/images'
import { buildJsonLd, serializeJsonLd } from '@/lib/jsonld'
import { isLang, type Lang } from '@/lib/schema'
import { getPublicData } from '@/lib/server/data'
import { indexingAllowed, pagePath, pageUrl, siteUrl } from '@/lib/site-url'
import { buildView } from '@/lib/view'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  if (!isLang(lang)) return {}
  const data = await getPublicData()
  const t = siteDict[lang]
  const base = siteUrl()
  const description = tpl(t.meta.description, { hours: hoursLines(data.site.hours, lang).join('; ') })
  const featured = data.products.find((p) => p.heroSlot === 1 && p.image) ?? data.products.find((p) => p.image)
  const images = featured?.image
    ? [
        {
          url: shareImageUrl(featured.image, base),
          ...(isLocalImage(featured.image)
            ? { width: featured.image.width, height: featured.image.height }
            : { width: 1200, height: 630 }),
          alt: pick(featured.alt, lang) || pick(featured.name, lang),
        },
      ]
    : undefined
  const other: Lang = lang === 'ka' ? 'en' : 'ka'

  return {
    metadataBase: new URL(base),
    title: t.meta.title,
    description,
    alternates: {
      canonical: pagePath(lang),
      languages: { en: '/', ka: '/ka', 'x-default': '/' },
    },
    openGraph: {
      type: 'website',
      url: pagePath(lang),
      siteName: t.meta.siteName,
      title: t.meta.title,
      description,
      locale: t.meta.ogLocale,
      alternateLocale: [siteDict[other].meta.ogLocale],
      images,
    },
    twitter: { card: images ? 'summary_large_image' : 'summary', title: t.meta.title, description, images: images?.map((i) => i.url) },
    robots: indexingAllowed() ? { index: true, follow: true } : { index: false, follow: false },
  }
}

export default async function Page({ params }: Props) {
  const { lang } = await params
  if (!isLang(lang)) notFound()
  const data = await getPublicData()
  const view = buildView(data, lang)
  const t = siteDict[lang]
  const jsonLd = buildJsonLd(data, lang, { site: siteUrl(), page: pageUrl(lang) })

  return (
    <>
      <Header lang={lang} phone={view.info.phone} phoneDisplay={view.info.phoneDisplay} />
      <main id="top">
        <Hero lang={lang} discs={view.hero} hours={view.info.hours} />
        <section className="menu pad" id="menu" aria-labelledby="menu-h">
          <h2 id="menu-h" className="rv">
            {t.menu.title}
          </h2>
          <p className="intro rv">{t.menu.intro}</p>
          <Menu lang={lang} items={view.menu.items} cats={view.menu.cats} />
        </section>
        <Waitline lang={lang} ownerEmail={view.info.ownerEmail} />
        <About lang={lang} text={view.info.about} />
        <section className="rev pad" id="reviews" aria-labelledby="rev-h">
          <Reviews lang={lang} reviews={view.reviews} stats={view.stats} />
          <ReviewForm lang={lang} googleReviewUrl={view.info.googleReviewUrl} />
        </section>
        <Visit lang={lang} info={view.info} />
      </main>
      <Footer lang={lang} info={view.info} year={view.year} />
      <QuickBar lang={lang} directionsUrl={view.info.directionsUrl} />
      <PageEffects />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
    </>
  )
}
