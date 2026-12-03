'use client'
import { Fragment, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { REDUCED_MOTION, useMediaQuery } from '@/lib/client/use-media-query'
import { siteDict, tpl } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import { submitReview, type SubmitReviewError } from '@/lib/server/actions/public'

const REVIEWED_KEY = 'mirabelle:reviewed'
const EASE = 'cubic-bezier(.22,.8,.2,1)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim()
/** How long the visitor has spent on the form (the server rejects sub-3-second "visitors" as bots). */
const elapsedSince = (start: number | null) => (start === null ? 0 : Date.now() - start)

// Soft, per-browser memory that this visitor already left a review (the server enforces the real limits).
const noopSubscribe = () => () => {}
const alreadyReviewed = () => {
  try {
    return localStorage.getItem(REVIEWED_KEY) === 'true'
  } catch {
    return false
  }
}

export function ReviewForm({ lang, googleReviewUrl }: { lang: Lang; googleReviewUrl: string }) {
  const t = siteDict[lang]
  const calm = useMediaQuery(REDUCED_MOTION)
  const reviewedBefore = useSyncExternalStore(noopSubscribe, alreadyReviewed, () => false)
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [posting, setPosting] = useState(false)
  const [thanks, setThanks] = useState('')
  const [leaving, setLeaving] = useState(false)
  const openedAt = useRef<number | null>(null)
  const honeypot = useRef<HTMLInputElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const textInput = useRef<HTMLTextAreaElement>(null)
  const firstStar = useRef<HTMLInputElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const thanksRef = useRef<HTMLParagraphElement>(null)

  const markStart = () => {
    openedAt.current ??= Date.now()
  }

  const toStep2 = () => {
    markStart()
    if (cleanName(name).length < 2) {
      setError(t.form.errors.nameFirst)
      nameInput.current?.focus()
      return
    }
    setError('')
    setStep(2)
    requestAnimationFrame(() => textInput.current?.focus())
  }

  const messageFor = (code: SubmitReviewError) =>
    ({
      name: t.form.errors.name,
      rating: t.form.errors.rating,
      text: t.form.errors.text,
      wait: t.form.errors.wait,
      limit: t.form.errors.limit,
      unavailable: t.form.errors.unavailable,
      generic: t.form.errors.generic,
    })[code]

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (step === 1) return toStep2()
    if (posting) return
    // Same checks the server repeats, so most mistakes are caught instantly.
    if (!rating) {
      setError(t.form.errors.rating)
      firstStar.current?.focus()
      return
    }
    if (text.trim().length < 5 || text.trim().length > 500) {
      setError(t.form.errors.text)
      textInput.current?.focus()
      return
    }
    setError('')
    setPosting(true)
    const result = await submitReview({
      name: cleanName(name),
      rating,
      text,
      lang,
      website: honeypot.current?.value ?? '',
      elapsedMs: elapsedSince(openedAt.current),
    }).catch(() => ({ ok: false as const, error: 'generic' as const }))
    setPosting(false)
    if (!result.ok) {
      setError(messageFor(result.error))
      if (result.error === 'name') {
        setStep(1)
        requestAnimationFrame(() => nameInput.current?.focus())
      } else if (result.error === 'text') textInput.current?.focus()
      return
    }
    try {
      localStorage.setItem(REVIEWED_KEY, 'true')
    } catch {
      /* ignore */
    }
    await showThanks(tpl(t.form.thanks, { name: cleanName(name) }))
  }

  const showThanks = async (message: string) => {
    if (calm || !wrap.current) {
      setThanks(message)
      return
    }
    const from = wrap.current.offsetHeight
    setLeaving(true)
    await sleep(280)
    setThanks(message)
    requestAnimationFrame(() => {
      if (!wrap.current) return
      const to = wrap.current.offsetHeight
      wrap.current.style.overflow = 'hidden'
      wrap.current
        .animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 500, easing: EASE })
        .finished.then(() => {
          if (wrap.current) wrap.current.style.overflow = ''
        })
      thanksRef.current?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], {
        duration: 500,
        easing: EASE,
      })
    })
  }

  if (reviewedBefore && !thanks) {
    return googleReviewUrl ? <GoogleLink href={googleReviewUrl} label={t.reviews.google} /> : null
  }

  return (
    <div id="fwrap" ref={wrap}>
      {thanks ? (
        <p className="thanks" role="status" ref={thanksRef}>
          {thanks}
        </p>
      ) : (
        <form className={`rform rv${leaving ? ' leaving' : ''}`} noValidate onSubmit={onSubmit} onFocus={markStart}>
          <h3>{t.form.title}</h3>
          <div hidden={step !== 1}>
            <label className="f" htmlFor="rn">
              {t.form.name}
            </label>
            <input
              ref={nameInput}
              type="text"
              id="rn"
              name="name"
              maxLength={40}
              autoComplete="name"
              spellCheck={false}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="button" className="btn" onClick={toStep2}>
              {t.form.continue}
            </button>
          </div>
          <div hidden={step !== 2}>
            <p>{tpl(t.form.hi, { name: cleanName(name) })}</p>
            <fieldset className="rate">
              <legend className="vh">{t.form.rating}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <Fragment key={n}>
                  <input
                    ref={n === 1 ? firstStar : undefined}
                    type="radio"
                    name="rating"
                    id={`r${n}`}
                    value={n}
                    checked={rating === n}
                    onChange={() => setRating(n)}
                  />
                  <label htmlFor={`r${n}`}>
                    <span className="vh">{n === 1 ? t.form.star : tpl(t.form.stars, { n })}</span>
                    <span aria-hidden="true">★</span>
                  </label>
                </Fragment>
              ))}
            </fieldset>
            <label className="f" htmlFor="rt">
              {t.form.text}
            </label>
            <textarea
              ref={textInput}
              id="rt"
              name="review"
              rows={4}
              maxLength={500}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="rrow">
              <button type="submit" className="btn" aria-disabled={posting}>
                {posting ? t.form.posting : t.form.post}
              </button>
              <button
                type="button"
                className="btn alt"
                onClick={() => {
                  setStep(1)
                  requestAnimationFrame(() => nameInput.current?.focus())
                }}
              >
                {t.form.changeName}
              </button>
            </div>
          </div>
          <input ref={honeypot} className="hp" name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <p className="err" role="alert">
            {error}
          </p>
        </form>
      )}
      {googleReviewUrl && <GoogleLink href={googleReviewUrl} label={t.reviews.google} />}
    </div>
  )
}

function GoogleLink({ href, label }: { href: string; label: string }) {
  return (
    <p className="gl">
      <a className="btn" href={href} target="_blank" rel="noopener">
        {label}
      </a>
    </p>
  )
}
