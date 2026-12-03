'use client'
import { useMemo, useState, type FormEvent } from 'react'
import { siteDict } from '@/lib/i18n/site'
import { settingsSchema, type DayHours, type SiteSettings } from '@/lib/schema'
import { saveSettings } from '@/lib/server/actions/admin'
import { BiField, ErrorSummary, useAdmin, useRunAction, useUnsavedWarning, type FieldErrors } from './ui'

type Draft = Omit<SiteSettings, 'geo'> & { geo: string }

const DEFAULT_DAY = { open: '08:30', close: '21:00' }

const toDraft = (s: SiteSettings): Draft => ({ ...s, geo: s.geo ? `${s.geo.lat}, ${s.geo.lng}` : '' })

function parseGeo(text: string): SiteSettings['geo'] | 'invalid' {
  if (!text.trim()) return null
  const parts = text.split(/[,\s]+/).filter(Boolean).map(Number)
  if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) return 'invalid'
  return { lat: parts[0], lng: parts[1] }
}

export function InfoForm({ settings }: { settings: SiteSettings }) {
  const { t, lang } = useAdmin()
  const run = useRunAction()
  const initial = useMemo(() => toDraft(settings), [settings])
  const [draft, setDraft] = useState<Draft>(initial)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const days = siteDict[lang].days
  useUnsavedWarning(dirty)

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setDay = (i: number, value: DayHours) => setDraft((d) => ({ ...d, hours: d.hours.map((h, j) => (j === i ? value : h)) }))

  const messageFor = (path: string) =>
    path.startsWith('street') ? t.info.errors.street
      : path.startsWith('city') ? t.info.errors.city
        : path === 'phone' ? t.info.errors.phone
          : path.startsWith('social') || path === 'mapsUrl' || path === 'googleReviewUrl' ? t.info.errors.url
            : path === 'ownerEmail' ? t.info.errors.email
            : path.startsWith('hours') ? t.info.errors.hours
              : path.startsWith('geo') ? t.info.errors.geo
                : t.info.errors.generic

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    const geo = parseGeo(draft.geo)
    const next: FieldErrors = {}
    if (geo === 'invalid') next.geo = t.info.errors.geo
    const candidate = { ...draft, geo: geo === 'invalid' ? null : geo }
    const parsed = settingsSchema.safeParse(candidate)
    if (!parsed.success) for (const issue of parsed.error.issues) next[issue.path.join('.')] ??= messageFor(issue.path.join('.'))
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    const result = await run(() => saveSettings(candidate))
    setSaving(false)
    if (!result.ok && result.error.startsWith('invalid:')) {
      const path = result.error.slice('invalid:'.length)
      setErrors({ [path]: messageFor(path) })
    }
  }

  const input = (key: 'name' | 'postalCode' | 'phone' | 'phoneDisplay' | 'mapsUrl' | 'googleReviewUrl' | 'ownerEmail', label: string, opts: { type?: string; hint?: string; inputMode?: 'tel' | 'url' | 'email' } = {}) => {
    const id = `f-${key}`
    const err = errors[key]
    const describedBy = [opts.hint && `${id}-hint`, err && `${id}-err`].filter(Boolean).join(' ') || undefined
    return (
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input id={id} type={opts.type ?? 'text'} inputMode={opts.inputMode} value={draft[key]} onChange={(e) => set(key, e.target.value)} aria-invalid={err ? true : undefined} aria-describedby={describedBy} autoComplete="off" />
        {opts.hint && <p className="hint" id={`${id}-hint`}>{opts.hint}</p>}
        {err && <p className="ferr" id={`${id}-err`}>{err}</p>}
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="a-head">
        <h1>{t.info.title}</h1>
        <button type="submit" className="b" aria-disabled={saving}>
          {saving ? t.common.saving : t.common.save}
        </button>
      </div>
      <ErrorSummary errors={errors} title={t.info.errors.generic} />

      <section className="sect">
        {input('name', t.info.name)}
        <BiField name="tagline" label={t.info.tagline} value={draft.tagline} onChange={(v) => set('tagline', v)} maxLength={160} />
        <BiField name="about" label={t.info.about} value={draft.about} onChange={(v) => set('about', v)} multiline maxLength={2000} />
      </section>

      <section className="sect">
        <BiField name="street" label={t.info.street} value={draft.street} onChange={(v) => set('street', v)} errors={errors} maxLength={120} required />
        <BiField name="city" label={t.info.city} value={draft.city} onChange={(v) => set('city', v)} errors={errors} maxLength={60} required />
        <div className="row2">
          {input('phone', t.info.phone, { type: 'tel', inputMode: 'tel' })}
          {input('phoneDisplay', t.info.phoneDisplay)}
        </div>
        {input('postalCode', t.info.postalCode)}
      </section>

      <section className="sect">
        <h3>{t.info.hours}</h3>
        <button type="button" className="b alt small" style={{ marginBottom: '.75rem' }} onClick={() => set('hours', Array(7).fill(draft.hours[0]))}>
          {t.info.copyMonday}
        </button>
        <div className="hours-grid">
          {draft.hours.map((h, i) => (
            <fieldset key={i} className="hrow">
              <legend className="vh">{days[i]}</legend>
              <span className="day" aria-hidden="true">
                {days[i]}
              </span>
              <label className="chk">
                <input type="checkbox" checked={h === null} onChange={(e) => setDay(i, e.target.checked ? null : (initial.hours[i] ?? DEFAULT_DAY))} />
                {t.info.closed}
              </label>
              {h && (
                <div className="times">
                  <label className="vh" htmlFor={`f-hours-${i}-open`}>{`${days[i]} — ${t.info.opens}`}</label>
                  <input id={`f-hours-${i}-open`} type="time" value={h.open} onChange={(e) => setDay(i, { ...h, open: e.target.value })} aria-invalid={errors[`hours.${i}.open`] ? true : undefined} />
                  <span aria-hidden="true">–</span>
                  <label className="vh" htmlFor={`f-hours-${i}-close`}>{`${days[i]} — ${t.info.closes}`}</label>
                  <input id={`f-hours-${i}-close`} type="time" value={h.close} onChange={(e) => setDay(i, { ...h, close: e.target.value })} aria-invalid={errors[`hours.${i}.close`] ? true : undefined} />
                </div>
              )}
            </fieldset>
          ))}
        </div>
      </section>

      <section className="sect">
        <h3>{t.info.links}</h3>
        {(['instagram', 'facebook', 'tiktok'] as const).map((k) => {
          const id = `f-social-${k}`
          const err = errors[`social.${k}`]
          return (
            <div key={k} className="field">
              <label htmlFor={id}>{t.info[k]}</label>
              <input id={id} type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://…" value={draft.social[k]} onChange={(e) => set('social', { ...draft.social, [k]: e.target.value })} aria-invalid={err ? true : undefined} aria-describedby={err ? `${id}-err` : undefined} />
              {err && <p className="ferr" id={`${id}-err`}>{err}</p>}
            </div>
          )
        })}
        {input('mapsUrl', t.info.mapsUrl, { type: 'url', inputMode: 'url', hint: t.info.mapsHint })}
        {input('googleReviewUrl', t.info.reviewUrl, { type: 'url', inputMode: 'url', hint: t.info.reviewHint })}
        {input('ownerEmail', t.info.ownerEmail, { type: 'email', inputMode: 'email', hint: t.info.ownerEmailHint })}
        <div className="field">
          <label htmlFor="f-geo">{t.info.geo}</label>
          <input id="f-geo" type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={draft.geo} onChange={(e) => set('geo', e.target.value)} placeholder="42.2700, 42.7000…" aria-describedby={errors.geo ? 'f-geo-err' : 'f-geo-hint'} aria-invalid={errors.geo ? true : undefined} />
          <p className="hint" id="f-geo-hint">{t.info.geoHint}</p>
          {errors.geo && <p className="ferr" id="f-geo-err">{errors.geo}</p>}
        </div>
      </section>

      <button type="submit" className="b" aria-disabled={saving}>
        {saving ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}
