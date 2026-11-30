'use client'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { REDUCED_MOTION, useMediaQuery } from '@/lib/client/use-media-query'
import { formatDecimal } from '@/lib/format'
import { siteDict, tpl } from '@/lib/i18n/site'
import { isReviewSort, newestWithRating, REVIEW_SORTS, type ReviewSort } from '@/lib/reviews'
import type { Lang, ReviewStats } from '@/lib/schema'
import { countLabel, type ReviewView } from '@/lib/view'

const EASE = 'cubic-bezier(.22,.8,.2,1)'
const FILTER_LIMIT = 4
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)

export function Reviews({ lang, reviews, stats }: { lang: Lang; reviews: ReviewView[]; stats: ReviewStats }) {
  const t = siteDict[lang]
  const [sort, setSort] = useState<ReviewSort>('recent')
  const [page, setPage] = useState(0)
  // A clicked rating bar: show only the newest few reviews with that many stars.
  const [rating, setRating] = useState<number | null>(null)
  const mobile = useMediaQuery('(max-width: 700px)')
  const calm = useMediaQuery(REDUCED_MOTION)
  const size = mobile ? 3 : 4
  const list = useRef<HTMLUListElement>(null)
  const minHeight = useRef({ size, px: 0 })
  const changed = useRef(false)

  const sorted = useMemo(() => [...reviews].sort(REVIEW_SORTS[sort]), [reviews, sort])
  const pages = rating ? 1 : Math.max(1, Math.ceil(sorted.length / size))
  const current = Math.min(page, pages - 1)
  const shown = rating ? newestWithRating(reviews, rating, FILTER_LIMIT) : sorted.slice(current * size, current * size + size)
  const fmt1 = { format: (n: number) => formatDecimal(n, 1, lang) }

  // Keep the list from jumping when a short last page is shown.
  useLayoutEffect(() => {
    const el = list.current
    if (!el) return
    if (minHeight.current.size !== size) minHeight.current = { size, px: 0 }
    el.style.minHeight = ''
    if (shown.length === size) minHeight.current.px = Math.max(minHeight.current.px, el.offsetHeight)
    el.style.minHeight = `${minHeight.current.px}px`
  }, [shown.length, size, current, sort, rating])

  // Gentle fade-in of the new cards after a sort or page change.
  useEffect(() => {
    if (!changed.current || calm || !list.current) return
    list.current.querySelectorAll('li').forEach((li, i) =>
      li.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], {
        duration: 340,
        delay: i * 70,
        easing: EASE,
        fill: 'backwards',
      }),
    )
  }, [current, sort, rating, calm])

  const go = (p: number) => {
    changed.current = true
    setPage(p)
  }
  const pickRating = (n: number | null) => {
    changed.current = true
    setRating(n)
    setPage(0)
  }

  return (
    <>
      <div className={`rtop rv${stats.total ? '' : ' none'}`}>
        <h2 id="rev-h">{t.reviews.title}</h2>
        {rating ? (
          <button type="button" className="btn alt fchip" onClick={() => pickRating(null)}>
            <span aria-hidden="true">✕</span> {t.reviews.showAll}
          </button>
        ) : (
        <label className="sort">
          <span className="vh">{t.reviews.sortLabel}</span>
          <select
            value={sort}
            onChange={(e) => {
              if (!isReviewSort(e.target.value)) return
              changed.current = true
              setSort(e.target.value)
              setPage(0)
            }}
          >
            <option value="recent">{t.reviews.sort.recent}</option>
            <option value="high">{t.reviews.sort.high}</option>
            <option value="low">{t.reviews.sort.low}</option>
          </select>
        </label>
        )}
        <div className="sum">
          <b>{stats.total ? fmt1.format(stats.avg) : '–'}</b>
          <div>
            <span className="st" role="img" aria-label={tpl(t.reviews.starsAria, { n: fmt1.format(stats.avg) })}>
              {stars(Math.round(stats.avg))}
            </span>
            <br />
            <span>{countLabel(stats.total, lang)}</span>
          </div>
        </div>
        <ul className="dist" aria-label={t.reviews.distAria}>
          {stats.dist.map((count, i) => {
            const pct = stats.total ? Math.round((count / stats.total) * 100) : 0
            const n = 5 - i
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={rating === n}
                  aria-label={tpl(t.reviews.showRating, { n, c: count })}
                  disabled={count === 0}
                  onClick={() => pickRating(rating === n ? null : n)}
                >
                  <span>{n} ★</span>
                  <span className="trk">
                    <i style={{ width: `${pct}%` }} />
                  </span>
                  <span>{pct}%</span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="rnote">
          <svg aria-hidden="true">
            <use href="#mark" />
          </svg>
          {t.reviews.note}
        </p>
        <span className="vh" aria-live="polite">
          {rating ? tpl(t.reviews.filtered, { n: rating }) : ''}
        </span>
      </div>
      <ul id="rl" ref={list}>
        {shown.length ? (
          shown.map((r) => (
            <li key={r.id}>
              <div className="rh">
                <b>{r.name}</b>
                <span className="st" role="img" aria-label={tpl(t.reviews.starsAria, { n: r.rating })}>
                  {stars(r.rating)}
                </span>
              </div>
              <p>{r.text}</p>
              <small>
                <time dateTime={r.createdAt}>{r.date}</time>
              </small>
            </li>
          ))
        ) : (
          <li className="empty">{t.reviews.empty}</li>
        )}
      </ul>
      {pages > 1 && (
        <nav className="pager" aria-label={t.reviews.pagerAria}>
          <button type="button" className="btn alt" aria-disabled={current === 0} onClick={() => current > 0 && go(current - 1)}>
            {t.reviews.prev}
          </button>
          <span aria-live="polite">{tpl(t.reviews.page, { p: current + 1, n: pages })}</span>
          <button
            type="button"
            className="btn alt"
            aria-disabled={current >= pages - 1}
            onClick={() => current < pages - 1 && go(current + 1)}
          >
            {t.reviews.next}
          </button>
        </nav>
      )}
    </>
  )
}
