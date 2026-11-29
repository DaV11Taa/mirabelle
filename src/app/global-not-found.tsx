import type { Metadata } from 'next'
import { MarkSprite } from '@/components/site/MarkSprite'
import { NotFoundContent } from '@/components/site/NotFoundContent'
import { fontVariables } from './fonts'
import './(site)/site.css'

export const metadata: Metadata = { title: 'Mirabelle — 404' }

/** Any URL with no matching route at all, e.g. /a/b/c. */
export default function GlobalNotFound() {
  return (
    <html lang="ka" className={fontVariables}>
      <body>
        <MarkSprite />
        <NotFoundContent />
      </body>
    </html>
  )
}
