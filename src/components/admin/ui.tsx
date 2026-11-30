'use client'
import { useRouter } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ADMIN_LANG_COOKIE, adminDict, type AdminDict } from '@/lib/i18n/admin'
import type { ActionResult, Lang, Localized } from '@/lib/schema'

/* ---------- context: language, toast, confirm ---------- */

interface AdminUi {
  lang: Lang
  t: AdminDict
  toast: (message: string, kind?: 'ok' | 'err') => void
  confirm: (message: string, confirmLabel?: string) => Promise<boolean>
}

const Ctx = createContext<AdminUi | null>(null)

export function useAdmin() {
  const ui = useContext(Ctx)
  if (!ui) throw new Error('useAdmin must be used inside <AdminProviders>')
  return ui
}

export function AdminProviders({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = adminDict[lang]
  const [toastState, setToastState] = useState<{ message: string; kind: 'ok' | 'err'; id: number } | null>(null)
  const [ask, setAsk] = useState<{ message: string; label: string; resolve: (v: boolean) => void } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    if (!toastState) return
    const id = setTimeout(() => setToastState(null), toastState.kind === 'err' ? 6000 : 3500)
    return () => clearTimeout(id)
  }, [toastState])

  useEffect(() => {
    if (ask && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [ask])

  const toast = useCallback((message: string, kind: 'ok' | 'err' = 'ok') => setToastState({ message, kind, id: Date.now() }), [])
  const confirm = useCallback(
    (message: string, label?: string) => new Promise<boolean>((resolve) => setAsk({ message, label: label ?? t.common.confirmDelete, resolve })),
    [t],
  )
  const answer = (value: boolean) => {
    ask?.resolve(value)
    dialog.current?.close()
    setAsk(null)
  }

  return (
    <Ctx.Provider value={{ lang, t, toast, confirm }}>
      {children}
      <div aria-live="polite" role="status">
        {toastState && (
          <p key={toastState.id} className={`toast${toastState.kind === 'err' ? ' err' : ''}`}>
            {toastState.message}
          </p>
        )}
      </div>
      <dialog
        ref={dialog}
        className="confirm"
        onCancel={(e) => {
          e.preventDefault()
          answer(false)
        }}
      >
        <p>{ask?.message}</p>
        <div className="btns">
          <button type="button" className="b alt" onClick={() => answer(false)} autoFocus>
            {t.common.cancel}
          </button>
          <button type="button" className="b danger" onClick={() => answer(true)}>
            {ask?.label}
          </button>
        </div>
      </dialog>
    </Ctx.Provider>
  )
}

/** Runs a Server Action: shows the right message, and sends the owner to the login page if the session ended. */
export function useRunAction() {
  const { t, toast } = useAdmin()
  const router = useRouter()
  return useCallback(
    async <T,>(call: () => Promise<ActionResult<T>>, opts: { success?: string | false; refresh?: boolean } = {}) => {
      let result: ActionResult<T>
      try {
        result = await call()
      } catch {
        result = { ok: false, error: 'failed' }
      }
      if (result.ok) {
        if (opts.success !== false) toast(opts.success ?? t.common.saved)
        if (opts.refresh !== false) router.refresh()
      } else if (result.error === 'auth') {
        toast(t.common.authLost, 'err')
        router.push('/admin/login')
      } else if (!result.error.startsWith('invalid')) {
        toast(t.common.failed, 'err')
      }
      return result
    },
    [router, t, toast],
  )
}

/* ---------- small components ---------- */

export function Switch({ checked, onChange, label, onText, offText, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; onText?: string; offText?: string; disabled?: boolean }) {
  return (
    <label className="sw">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" aria-hidden="true" />
      <span>{label}</span>
      {(onText || offText) && <span className="state">{checked ? onText : offText}</span>}
    </label>
  )
}

export type FieldErrors = Record<string, string>

/** Paired Georgian + English inputs. Error keys look like "name.ka". */
export function BiField({
  name,
  label,
  value,
  onChange,
  errors,
  multiline,
  required,
  maxLength,
}: {
  name: string
  label: string
  value: Localized
  onChange: (v: Localized) => void
  errors?: FieldErrors
  multiline?: boolean
  required?: boolean
  maxLength?: number
}) {
  const { t } = useAdmin()
  return (
    <fieldset className="field">
      <legend className="label">{label}</legend>
      <div className="pair">
        {(['ka', 'en'] as const).map((l) => {
          const id = `f-${name}-${l}`
          const err = errors?.[`${name}.${l}`]
          const common = {
            id,
            value: value[l],
            maxLength,
            lang: l,
            autoComplete: 'off',
            'aria-invalid': err ? true : undefined,
            'aria-describedby': err ? `${id}-err` : undefined,
            required: required && l === 'ka',
          }
          return (
            <div key={l}>
              <label className="lang" htmlFor={id}>
                {l === 'ka' ? t.common.ka : t.common.en}
                {l === 'en' && <span>({t.common.optional})</span>}
              </label>
              {multiline ? (
                <textarea {...common} rows={3} onChange={(e) => onChange({ ...value, [l]: e.target.value })} />
              ) : (
                <input type="text" {...common} onChange={(e) => onChange({ ...value, [l]: e.target.value })} />
              )}
              {err && (
                <p className="ferr" id={`${id}-err`}>
                  {err}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Focusable list of problems at the top of a form, linking to each field. */
export function ErrorSummary({ errors, title }: { errors: FieldErrors; title: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const entries = Object.entries(errors)
  useEffect(() => {
    if (entries.length) ref.current?.focus()
  }, [entries.length])
  if (!entries.length) return null
  return (
    <div className="summary" role="alert" tabIndex={-1} ref={ref} aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <ul>
        {entries.map(([key, message]) => (
          <li key={key}>
            <a href={`#f-${key.replaceAll('.', '-')}`}>{message}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** While there are unsaved changes: warn before closing the tab, and ask before following a link inside the admin. */
export function useUnsavedWarning(dirty: boolean) {
  const { t } = useAdmin()
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    // Client-side navigation doesn't fire beforeunload, so catch link clicks too.
    // The admin tabs ([data-tab]) are exempt: switching keeps every tab's unsaved edits on screen.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest('a[href]') as HTMLAnchorElement | null
      if (!link || link.target === '_blank' || link.hasAttribute('data-tab') || e.defaultPrevented) return
      if (!window.confirm(t.common.unsaved)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty, t])
}

/* ---------- icons (decorative; buttons carry the accessible name) ---------- */

const paths = {
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z',
}
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

/* ---------- header controls ---------- */

export function LangSwitch() {
  const { t, lang } = useAdmin()
  const router = useRouter()
  const next: Lang = lang === 'ka' ? 'en' : 'ka'
  return (
    <button
      type="button"
      lang={next}
      aria-label={t.nav.switchAria}
      onClick={() => {
        document.cookie = `${ADMIN_LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
        router.refresh()
      }}
    >
      {t.nav.switchTo}
    </button>
  )
}

export function SignOutButton() {
  const { t } = useAdmin()
  const router = useRouter()
  return (
    <button
      type="button"
      className="linkbtn"
      onClick={async () => {
        await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => null)
        router.replace('/admin/login')
        router.refresh()
      }}
    >
      {t.nav.signOut}
    </button>
  )
}
