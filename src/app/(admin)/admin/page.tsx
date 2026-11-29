import { Suspense } from 'react'
import { AdminLoading, AdminShell, SetupNotice } from '@/components/admin/AdminShell'
import { ProductsManager } from '@/components/admin/ProductsManager'
import { readCategories, readProducts } from '@/lib/server/records'
import { adminContext } from '@/lib/server/session'

export default function ProductsPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Products />
    </Suspense>
  )
}

async function Products() {
  const ctx = await adminContext()
  if (ctx.state === 'setup') return <SetupNotice lang={ctx.lang} />
  const [products, categories] = await Promise.all([readProducts(), readCategories()])
  return (
    <AdminShell lang={ctx.lang} admin={ctx.admin} active="products">
      <ProductsManager products={products} categories={categories} />
    </AdminShell>
  )
}
