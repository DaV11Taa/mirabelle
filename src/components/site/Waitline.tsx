'use client'
import { useRef, useState, type FormEvent } from 'react'
import { siteDict } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import { joinWaitline, type JoinWaitlineError } from '@/lib/server/actions/public'

export function Waitline({ lang, ownerEmail }: { lang: Lang; ownerEmail: string }) {
  const t = siteDict[lang].waitline
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)
  const [posting, setPosting] = useState(false)
  const startedAt = useRef<number | null>(null)
  const honeypot = useRef<HTMLInputElement>(null)

  const markStart = () => {
    startedAt.current ??= Date.now()
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (posting) return
    markStart()
    setError('')
    setPosting(true)
    const result = await joinWaitline({
      email,
      lang,
      website: honeypot.current?.value ?? '',
      elapsedMs: Date.now() - (startedAt.current ?? Date.now()),
    }).catch(() => ({ ok: false as const, error: 'generic' as const }))
    setPosting(false)
    if (!result.ok) {
      setError(t.errors[result.error as JoinWaitlineError])
      return
    }
    setJoined(true)
  }

  return (
    <section className="waitline pad" id="waitline" aria-labelledby="waitline-h">
      <div className="wlin rv">
        <div className="wlcopy">
          <h2 id="waitline-h">{t.title}</h2>
          <p>{t.intro}</p>
          {ownerEmail && (
            <p className="wldirect">
              {t.direct} <a href={`mailto:${ownerEmail}`}>{ownerEmail}</a>
            </p>
          )}
        </div>
        <div className="wlform">
          {joined ? (
            <p className="thanks" role="status">{t.success}</p>
          ) : (
            <form onSubmit={onSubmit} onFocus={markStart}>
              <label className="f" htmlFor="waitline-email">{t.email}</label>
              <input
                id="waitline-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                maxLength={254}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-describedby={error ? 'waitline-error' : undefined}
                aria-invalid={error ? true : undefined}
              />
              <input ref={honeypot} className="hp" name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              <button className="btn" type="submit" aria-disabled={posting}>
                {posting ? t.joining : t.join}
              </button>
              <p className="err" id="waitline-error" role="alert">{error}</p>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
