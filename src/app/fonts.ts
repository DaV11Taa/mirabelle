import { Fraunces, Instrument_Sans } from 'next/font/google'
import localFont from 'next/font/local'

/* Self-hosted at build time by next/font (no Google Fonts request at runtime).
   Fraunces and Instrument Sans have no Georgian letters, so Georgian text falls through
   to the Noto Georgian faces (see the --serif / --sans stacks in site.css and admin.css). */

export const fraunces = Fraunces({
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz', 'SOFT'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
})

export const instrumentSans = Instrument_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-instrument',
  display: 'swap',
})

/* Noto Georgian (OFL, files from @fontsource-variable, Georgian letters only). Self-hosted from
   src/assets/fonts so we can scale it: at the same font-size its letters are about 25% (serif) and
   6% (sans) taller than the Latin lowercase of Fraunces / Instrument Sans, so Georgian pages looked
   bigger than English ones. size-adjust brings the Georgian letter body to the Latin x-height.
   unicode-range (Georgian blocks only) keeps Latin letters, digits and ₾ in Fraunces / Instrument Sans.
   next/font needs literal options, hence the repeated range below. */
export const notoSerifGeorgian = localFont({
  src: '../assets/fonts/noto-serif-georgian-wght.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-serif-ka',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'size-adjust', value: '82%' },
    { prop: 'unicode-range', value: 'U+0589, U+10A0-10FF, U+1C90-1CBA, U+1CBD-1CBF, U+205A, U+2D00-2D2F, U+2E31' },
  ],
})

export const notoSansGeorgian = localFont({
  src: '../assets/fonts/noto-sans-georgian-wght.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-sans-ka',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'size-adjust', value: '94%' },
    { prop: 'unicode-range', value: 'U+0589, U+10A0-10FF, U+1C90-1CBA, U+1CBD-1CBF, U+205A, U+2D00-2D2F, U+2E31' },
  ],
})

export const fontVariables = [fraunces, instrumentSans, notoSerifGeorgian, notoSansGeorgian].map((f) => f.variable).join(' ')
