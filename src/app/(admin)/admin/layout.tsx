import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { MarkSprite } from '@/components/site/MarkSprite'
import { fontVariables } from '../../fonts'
import './admin.css'

export const metadata: Metadata = {
  title: 'Mirabelle — Admin',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#661e24' }

/** Separate root layout: the admin shares no CSS or scripts with the public site. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="admin">
        <MarkSprite />
        {children}
      </body>
    </html>
  )
}
