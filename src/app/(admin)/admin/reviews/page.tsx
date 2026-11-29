import { Suspense } from 'react'
import { AdminLoading, AdminShell, SetupNotice } from '@/components/admin/AdminShell'
import { ReviewsManager } from '@/components/admin/ReviewsManager'
import { readReviews } from '@/lib/server/records'
import { adminContext } from '@/lib/server/session'

export default function ReviewsPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Reviews />
    </Suspense>
  )
}

async function Reviews() {
  const ctx = await adminContext()
  if (ctx.state === 'setup') return <SetupNotice lang={ctx.lang} />
  const [pending, published, hidden] = await Promise.all([readReviews('pending'), readReviews('published'), readReviews('hidden')])
  return (
    <AdminShell lang={ctx.lang} admin={ctx.admin} active="reviews">
      <ReviewsManager reviews={{ pending, published, hidden }} />
    </AdminShell>
  )
}
