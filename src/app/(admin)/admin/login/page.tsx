import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { AdminLoading } from '@/components/admin/AdminShell'
import { LoginForm } from '@/components/admin/LoginForm'
import { AdminProviders, LangSwitch } from '@/components/admin/ui'
import { getAdmin, adminLang } from '@/lib/server/session'

export default function LoginPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Login />
    </Suspense>
  )
}

async function Login() {
  await connection() // per-request only: checking an existing session reads the clock
  const [lang, admin] = await Promise.all([adminLang(), getAdmin()])
  if (admin) redirect('/admin')
  return (
    <AdminProviders lang={lang}>
      <main className="login">
        <div className="a-tools lang-switch" style={{ color: 'var(--wine)' }}>
          <LangSwitch />
        </div>
        <LoginForm />
      </main>
    </AdminProviders>
  )
}
