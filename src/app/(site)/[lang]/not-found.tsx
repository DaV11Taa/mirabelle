import type { Metadata } from 'next'
import { NotFoundContent } from '@/components/site/NotFoundContent'

export const metadata: Metadata = { title: 'Mirabelle — 404' }

/** One-segment URLs like /menu-old match the [lang] route; the page sends them here. */
export default function NotFound() {
  return <NotFoundContent />
}
