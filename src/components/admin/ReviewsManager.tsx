'use client'
import { useState } from 'react'
import { formatDate } from '@/lib/format'
import type { Review, ReviewStatus } from '@/lib/schema'
import { deleteReview, setReviewStatus } from '@/lib/server/actions/admin'
import { useAdmin, useRunAction } from './ui'

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)

export function ReviewsManager({ reviews }: { reviews: Record<ReviewStatus, Review[]> }) {
  const { t, lang, confirm } = useAdmin()
  const run = useRunAction()
  const [tab, setTab] = useState<ReviewStatus>(reviews.pending.length ? 'pending' : 'published')
  const [busy, setBusy] = useState<string | null>(null)

  const act = async (id: string, fn: () => ReturnType<typeof deleteReview>) => {
    setBusy(id)
    await run(fn)
    setBusy(null)
  }

  const list = reviews[tab]
  return (
    <>
      <div className="a-head">
        <h1>{t.reviews.title}</h1>
      </div>
      <p className="policy">{t.reviews.policy}</p>
      <div className="rtabs" role="group" aria-label={t.reviews.title}>
        {(['pending', 'published', 'hidden'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={tab === s} onClick={() => setTab(s)}>
            {t.reviews[s]}
            <span className="count">{reviews[s].length}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="empty card">{t.reviews.empty[tab]}</p>
      ) : (
        <ul className="plist">
          {list.map((r) => (
            <li key={r.id} className="card rcard" aria-busy={busy === r.id}>
              <header>
                <b>{r.name}</b>
                <span className="stars" role="img" aria-label={`${r.rating} / 5`}>
                  {stars(r.rating)}
                </span>
              </header>
              <p>{r.text}</p>
              <small>
                <time dateTime={r.createdAt}>{formatDate(r.createdAt, lang)}</time> · {t.reviews.language[r.lang]}
              </small>
              <div className="pactions">
                {r.status !== 'published' && (
                  <button type="button" className="b small" onClick={() => act(r.id, () => setReviewStatus(r.id, 'published'))}>
                    {t.reviews.approve}
                  </button>
                )}
                {r.status !== 'hidden' && (
                  <button type="button" className="b alt small" onClick={() => act(r.id, () => setReviewStatus(r.id, 'hidden'))}>
                    {t.reviews.hide}
                  </button>
                )}
                <span className="spacer" />
                <button
                  type="button"
                  className="b danger alt small"
                  onClick={async () => {
                    if (await confirm(t.reviews.deleteConfirm)) await act(r.id, () => deleteReview(r.id))
                  }}
                >
                  {t.common.delete}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
