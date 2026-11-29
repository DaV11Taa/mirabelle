import { Fraunces, Instrument_Sans, Noto_Sans_Georgian, Noto_Serif_Georgian } from 'next/font/google'

/* Self-hosted at build time by next/font (no Google Fonts request at runtime).
   Fraunces and Instrument Sans have no Georgian letters, so Georgian text falls through
   to the Noto Georgian faces (see the --serif / --sans stacks in site.css). */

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

export const notoSerifGeorgian = Noto_Serif_Georgian({
  subsets: ['georgian'],
  variable: '--font-serif-ka',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
})

export const notoSansGeorgian = Noto_Sans_Georgian({
  subsets: ['georgian'],
  variable: '--font-sans-ka',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
})

export const fontVariables = [fraunces, instrumentSans, notoSerifGeorgian, notoSansGeorgian].map((f) => f.variable).join(' ')
