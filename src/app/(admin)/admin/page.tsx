import { Suspense } from 'react'
import { AdminLoading, AdminShell, SetupNotice } from '@/components/admin/AdminShell'
import { AdminsManager } from '@/components/admin/AdminsManager'
import { InfoForm } from '@/components/admin/InfoForm'
import { ProductsManager } from '@/components/admin/ProductsManager'
import { ReviewsManager } from '@/components/admin/ReviewsManager'
import { WaitlineManager } from '@/components/admin/WaitlineManager'
import { readAdmins } from '@/lib/server/admins'
import { readCategories, readProducts, readReviews, readSettings, readWaitlineSignups } from '@/lib/server/records'
import { adminContext } from '@/lib/server/session'

/** The whole admin is this one page; the tabs switch on the client (see AdminTabs). */
export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Admin />
    </Suspense>
  )
}

async function Admin() {
  const ctx = await adminContext()
  if (ctx.state === 'setup') return <SetupNotice lang={ctx.lang} />
  // Everything the five tabs need, read in parallel (a few small Firestore queries).
  const [products, categories, pending, published, hidden, waitline, settings, admins] = await Promise.all([
    readProducts(),
    readCategories(),
    readReviews('pending'),
    readReviews('published'),
    readReviews('hidden'),
    readWaitlineSignups(),
    readSettings(),
    readAdmins(),
  ])
  return (
    <AdminShell
      lang={ctx.lang}
      admin={ctx.admin}
      pending={pending.length}
      waitlineCount={waitline.length}
      panels={{
        products: <ProductsManager products={products} categories={categories} />,
        reviews: <ReviewsManager reviews={{ pending, published, hidden }} />,
        waitline: <WaitlineManager signups={waitline} />,
        info: <InfoForm settings={settings} />,
        admins: <AdminsManager admins={admins} myUid={ctx.admin.uid} />,
      }}
    />
  )
}
