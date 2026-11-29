import { Suspense } from 'react'
import { AdminLoading, AdminShell, SetupNotice } from '@/components/admin/AdminShell'
import { AdminsManager } from '@/components/admin/AdminsManager'
import { readAdmins } from '@/lib/server/admins'
import { adminContext } from '@/lib/server/session'

export default function AdminsPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Admins />
    </Suspense>
  )
}

async function Admins() {
  const ctx = await adminContext()
  if (ctx.state === 'setup') return <SetupNotice lang={ctx.lang} />
  const admins = await readAdmins()
  return (
    <AdminShell lang={ctx.lang} admin={ctx.admin} active="admins">
      <AdminsManager admins={admins} myUid={ctx.admin.uid} />
    </AdminShell>
  )
}
