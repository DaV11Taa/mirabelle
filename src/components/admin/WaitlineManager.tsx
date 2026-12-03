'use client'
import { formatDate } from '@/lib/format'
import type { WaitlineSignup } from '@/lib/schema'
import { deleteWaitlineSignup } from '@/lib/server/actions/admin'
import { useAdmin, useRunAction } from './ui'

export function WaitlineManager({ signups }: { signups: WaitlineSignup[] }) {
  const { t, lang, confirm } = useAdmin()
  const run = useRunAction()

  return (
    <>
      <div className="a-head">
        <h1>{t.waitline.title}</h1>
        <span className="count">{signups.length}</span>
      </div>
      <p className="policy">{t.waitline.policy}</p>
      {signups.length === 0 ? (
        <p className="empty card">{t.waitline.empty}</p>
      ) : (
        <ul className="plist">
          {signups.map((signup) => (
            <li key={signup.id} className="card rcard">
              <header>
                <a href={`mailto:${signup.email}`}>
                  <b>{signup.email}</b>
                </a>
              </header>
              <small>
                <time dateTime={signup.createdAt}>{formatDate(signup.createdAt, lang)}</time>
              </small>
              <div className="pactions">
                <a className="b small" href={`mailto:${signup.email}`}>
                  {t.waitline.contact}
                </a>
                <span className="spacer" />
                <button
                  type="button"
                  className="b danger alt small"
                  onClick={async () => {
                    if (await confirm(t.waitline.deleteConfirm)) await run(() => deleteWaitlineSignup(signup.id))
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
