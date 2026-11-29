import type { Viewport } from 'next'
import type { ReactNode } from 'react'
import { MarkSprite } from '@/components/site/MarkSprite'
import { siteDict } from '@/lib/i18n/site'
import { isLang, LANGS } from '@/lib/schema'
import { fontVariables } from '../../fonts'
import '../site.css'

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }))
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#661e24',
}

/* Runs before first paint: applies the saved theme (no flash), turns on the scroll-in animations,
   and shows everything after 4 s if the page script never starts. */
const BOOT_SCRIPT = `(function(){var d=document.documentElement;d.classList.add('js');try{var s=JSON.parse(localStorage.getItem('mirabelle:theme')||'null');d.dataset.theme=s==='dark'||s==='light'?s:'light'}catch(e){d.dataset.theme='light'}setTimeout(function(){if(!window.__mb)d.classList.add('rv-off')},4000)})()`

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  // Unknown values (e.g. /old-page) still get a layout so the page's notFound() can show the styled 404 inside it.
  const { lang: param } = await params
  const lang = isLang(param) ? param : 'ka'
  return (
    // The boot script sets data-theme and classes before React loads.
    <html lang={lang} className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        {/* The hero photos come from Cloudinary: open the connection early. */}
        {process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && <link rel="preconnect" href="https://res.cloudinary.com" />}
      </head>
      <body>
        <a className="skip" href="#top">
          {siteDict[lang].skip}
        </a>
        <MarkSprite />
        {children}
      </body>
    </html>
  )
}
