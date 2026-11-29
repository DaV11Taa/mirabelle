import { Suspense } from 'react'
import { AdminLoading, AdminShell, SetupNotice } from '@/components/admin/AdminShell'
import { InfoForm } from '@/components/admin/InfoForm'
import { readSettings } from '@/lib/server/records'
import { adminContext } from '@/lib/server/session'

export default function InfoPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Info />
    </Suspense>
  )
}

async function Info() {
  const ctx = await adminContext()
  if (ctx.state === 'setup') return <SetupNotice lang={ctx.lang} />
  const settings = await readSettings()
  return (
    <AdminShell lang={ctx.lang} admin={ctx.admin} active="info">
      <InfoForm settings={settings} />
    </AdminShell>
  )
}
