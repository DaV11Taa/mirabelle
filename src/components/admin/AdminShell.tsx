import Link from 'next/link'
import type { ReactNode } from 'react'
import { adminDict } from '@/lib/i18n/admin'
import { tpl } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import { db } from '@/lib/server/firebase'
import type { Admin } from '@/lib/server/session'
import { AdminProviders, LangSwitch, SignOutButton } from './ui'

type Tab = 'products' | 'reviews' | 'info' | 'admins'

async function pendingCount() {
  try {
    const snap = await db().collection('reviews').where('status', '==', 'pending').count().get()
    return snap.data().count
  } catch {
    return 0
  }
}

export async function AdminShell({ lang, admin, active, children }: { lang: Lang; admin: Admin; active: Tab; children: ReactNode }) {
  const t = adminDict[lang]
  const pending = await pendingCount()
  const tabs: { id: Tab; href: string; label: string }[] = [
    { id: 'products', href: '/admin', label: t.nav.products },
    { id: 'reviews', href: '/admin/reviews', label: t.nav.reviews },
    { id: 'info', href: '/admin/info', label: t.nav.info },
    { id: 'admins', href: '/admin/admins', label: t.nav.admins },
  ]
  return (
    <AdminProviders lang={lang}>
      <a className="skip" href="#main">
        {t.nav.skip}
      </a>
      <header className="a-top">
        <div className="a-bar">
          <Link className="a-brand" href="/admin" translate="no">
            <svg aria-hidden="true">
              <use href="#mark" />
            </svg>
            mirabelle <small>admin</small>
          </Link>
          <div className="a-tools">
            <LangSwitch />
          </div>
        </div>
        <nav className="a-tabs" aria-label={t.title}>
          {tabs.map((tab) => (
            <Link key={tab.id} href={tab.href} aria-current={tab.id === active ? 'page' : undefined}>
              {tab.label}
              {tab.id === 'reviews' && pending > 0 && <span className="count">{pending}</span>}
            </Link>
          ))}
        </nav>
      </header>
      <main className="a-main" id="main" tabIndex={-1}>
        {/* Secondary actions live here rather than in the header, which has to fit a 360px phone. */}
        <div className="who">
          <span>{tpl(t.common.signedInAs, { email: admin.email })}</span>
          <span className="who-links">
            <a href={lang === 'ka' ? '/ka' : '/'} target="_blank" rel="noopener">
              {t.nav.viewSite}
            </a>
            <SignOutButton />
          </span>
        </div>
        <details className="help">
          <summary>{t.help.title}</summary>
          <ul>
            {t.help.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
        {children}
      </main>
    </AdminProviders>
  )
}

export function SetupNotice({ lang }: { lang: Lang }) {
  const t = adminDict[lang]
  return (
    <main className="login">
      <div className="card">
        <h1>{t.setup.title}</h1>
        <p className="lead">{t.setup.text}</p>
      </div>
    </main>
  )
}

export function AdminLoading() {
  return (
    <main className="login" aria-busy="true">
      <p className="empty">…</p>
    </main>
  )
}
