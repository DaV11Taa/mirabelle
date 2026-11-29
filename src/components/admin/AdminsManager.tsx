'use client'
import { useState, type FormEvent } from 'react'
import { formatDate } from '@/lib/format'
import { tpl } from '@/lib/i18n/site'
import type { AdminRow } from '@/lib/server/admins'
import { adminPasswordLink, inviteAdmin, removeAdmin } from '@/lib/server/actions/admin'
import { useAdmin, useRunAction } from './ui'

export function AdminsManager({ admins, myUid }: { admins: AdminRow[]; myUid: string }) {
  const { t, lang, confirm, toast } = useAdmin()
  const run = useRunAction()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [shared, setShared] = useState<{ email: string; link: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const a = t.admins

  const showLink = (data: { email: string; link: string }) => {
    setShared(data)
    setCopied(false)
  }

  const onInvite = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    const result = await run(() => inviteAdmin(email), { success: false })
    setBusy(false)
    if (result.ok) {
      setEmail('')
      showLink(result.data)
    } else if (result.error === 'invalid:email') setError(a.errors.email)
  }

  const onNewLink = async (uid: string) => {
    const result = await run(() => adminPasswordLink(uid), { success: false, refresh: false })
    if (result.ok) showLink(result.data)
  }

  const onRemove = async (row: AdminRow) => {
    if (!(await confirm(tpl(a.removeConfirm, { email: row.email })))) return
    const result = await run(() => removeAdmin(row.uid), { success: false })
    if (!result.ok && (result.error === 'self' || result.error === 'last')) toast(a.errors[result.error], 'err')
  }

  const copy = async () => {
    if (!shared) return
    try {
      await navigator.clipboard.writeText(shared.link)
      setCopied(true)
    } catch {
      /* the link stays visible and selectable */
    }
  }

  return (
    <>
      <div className="a-head">
        <h1>{a.title}</h1>
      </div>
      <p className="policy">{a.lead}</p>

      {shared && (
        <section className="sect" aria-live="polite">
          <h3>{tpl(a.linkTitle, { email: shared.email })}</h3>
          <p className="hint">{a.linkHint}</p>
          <input type="text" readOnly value={shared.link} aria-label={a.copy} onFocus={(e) => e.currentTarget.select()} style={{ margin: '.75rem 0' }} />
          <button type="button" className="b" onClick={copy}>
            {copied ? a.copied : a.copy}
          </button>
        </section>
      )}

      <ul className="plist">
        {admins.map((row) => (
          <li key={row.uid} className="card rcard">
            <header>
              <b>
                {row.email}
                {row.uid === myUid && <> ({a.you})</>}
              </b>
            </header>
            <small>
              {!row.hasPassword ? a.waiting : row.lastSignIn ? tpl(a.lastSignIn, { date: formatDate(row.lastSignIn, lang) }) : a.never}
            </small>
            <div className="pactions">
              <button type="button" className="b alt small" onClick={() => onNewLink(row.uid)}>
                {a.newLink}
              </button>
              <span className="spacer" />
              {row.uid !== myUid && (
                <button type="button" className="b danger alt small" onClick={() => onRemove(row)}>
                  {a.remove}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <form className="sect" style={{ marginTop: '1.25rem' }} onSubmit={onInvite} noValidate>
        <h3>{a.addTitle}</h3>
        <div className="field">
          <label htmlFor="f-email">{a.email}</label>
          <input
            id="f-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'f-email-err' : undefined}
          />
          {error && (
            <p className="ferr" id="f-email-err">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="b" aria-disabled={busy}>
          {busy ? a.adding : a.add}
        </button>
      </form>
    </>
  )
}
