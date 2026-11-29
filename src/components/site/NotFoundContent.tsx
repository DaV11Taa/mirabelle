import { siteDict } from '@/lib/i18n/site'

/** Bilingual 404 body: we can't know the visitor's language for an unknown URL. */
export function NotFoundContent() {
  const ka = siteDict.ka.notFound
  const en = siteDict.en.notFound
  return (
    <main className="nf">
      <svg aria-hidden="true">
        <use href="#mark" />
      </svg>
      <h1>{ka.title}</h1>
      <p>{ka.text}</p>
      <p lang="en">
        {en.title}. {en.text}
      </p>
      <p className="vlinks">
        <a className="btn" href="/">
          {ka.back}
        </a>
        <a className="btn" href="/en" lang="en">
          {en.back}
        </a>
      </p>
    </main>
  )
}
