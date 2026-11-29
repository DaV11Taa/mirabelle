'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { clientAuth, clientFirebaseConfigured } from '@/lib/client/firebase'
import { useAdmin } from './ui'

export function LoginForm() {
  const { t } = useAdmin()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const configured = clientFirebaseConfigured()

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setNote('')
    if (!configured) return setError(t.login.errors.notConfigured)
    setBusy(true)
    try {
      const { signInWithEmailAndPassword, signOut } = await import('firebase/auth')
      const auth = await clientAuth()
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
      const idToken = await cred.user.getIdToken()
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      })
      await signOut(auth)
      if (res.ok) {
        router.replace('/admin')
        router.refresh()
        return
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      setError(body.error === 'not-admin' ? t.login.errors.notAdmin : body.error === 'not-configured' ? t.login.errors.notConfigured : t.login.errors.generic)
    } catch (err) {
      const code = (err as { code?: string }).code ?? ''
      setError(
        ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code)
          ? t.login.errors.invalid
          : code === 'auth/too-many-requests'
            ? t.login.errors.tooMany
            : t.login.errors.generic,
      )
    } finally {
      setBusy(false)
    }
  }

  const forgot = async () => {
    setError('')
    setNote('')
    if (!email.trim()) return setError(t.login.needEmail)
    if (!configured) return setError(t.login.errors.notConfigured)
    try {
      const { sendPasswordResetEmail } = await import('firebase/auth')
      await sendPasswordResetEmail(await clientAuth(), email.trim())
    } catch {
      /* Same message either way, so the form doesn't reveal which emails have accounts. */
    }
    setNote(t.login.resetSent)
  }

  return (
    <form className="card" onSubmit={onSubmit} noValidate>
      <p className="a-brand" translate="no">
        <svg aria-hidden="true">
          <use href="#mark" />
        </svg>
        mirabelle
      </p>
      <h1>{t.login.title}</h1>
      <p className="lead">{t.login.lead}</p>
      <div className="field">
        <label htmlFor="email">{t.login.email}</label>
        <input id="email" type="email" autoComplete="username" inputMode="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="password">{t.login.password}</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </div>
      <button type="submit" className="b" aria-disabled={busy}>
        {busy ? t.login.signingIn : t.login.submit}
      </button>{' '}
      <button type="button" className="linkbtn" onClick={forgot}>
        {t.login.forgot}
      </button>
      <div aria-live="polite">
        {error && <p className="alert">{error}</p>}
        {note && <p className="note">{note}</p>}
      </div>
    </form>
  )
}
