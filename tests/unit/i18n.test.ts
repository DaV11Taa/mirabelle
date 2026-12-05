import { describe, expect, it } from 'vitest'
import { adminDict } from '@/lib/i18n/admin'
import { siteDict, tpl } from '@/lib/i18n/site'
import { ALLERGENS, BADGES } from '@/lib/schema'

type Tree = { [k: string]: unknown }

/** Every leaf as [path, value]. */
function leaves(obj: unknown, path = ''): [string, unknown][] {
  if (Array.isArray(obj)) return obj.flatMap((v, i) => leaves(v, `${path}[${i}]`))
  if (obj && typeof obj === 'object') return Object.entries(obj as Tree).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k))
  return [[path, obj]]
}
const placeholders = (s: unknown) => (typeof s === 'string' ? [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort() : [])

describe.each([
  ['site', siteDict],
  ['admin', adminDict],
] as const)('%s texts', (_, dict) => {
  const ka = new Map(leaves(dict.ka))
  const en = new Map(leaves(dict.en))

  it('Georgian and English have exactly the same entries', () => {
    expect([...ka.keys()].sort()).toEqual([...en.keys()].sort())
  })
  it('no text is empty', () => {
    for (const [path, value] of [...ka, ...en]) {
      if (typeof value === 'string') expect(value.trim(), path).not.toBe('')
    }
  })
  it('both languages use the same {placeholders}', () => {
    for (const [path, value] of en) expect(placeholders(ka.get(path)), path).toEqual(placeholders(value))
  })
  it('the Georgian texts are actually Georgian (no English left untranslated)', () => {
    // Kept in English on the Georgian page on purpose (the owner's choice).
    const KEEP_ENGLISH = new Set(['hero.sub1'])
    const untranslated = [...en].filter(
      ([path, value]) =>
        typeof value === 'string' && value.length > 12 && ka.get(path) === value && !/^https?:|@|mirabelle/i.test(value) && !KEEP_ENGLISH.has(path),
    )
    expect(untranslated).toEqual([])
  })
  it('"Artisan bakery" stays in English on the Georgian page', () => {
    expect(siteDict.ka.hero.sub1).toBe('Artisan bakery')
  })
})

describe('site texts', () => {
  it('names every weekday, badge and allergen', () => {
    for (const lang of ['ka', 'en'] as const) {
      expect(siteDict[lang].days).toHaveLength(7)
      expect(siteDict[lang].daysOn).toHaveLength(7)
      for (const b of BADGES) expect(siteDict[lang].badges[b]).toBeTruthy()
      for (const a of ALLERGENS) expect(siteDict[lang].allergens[a]).toBeTruthy()
    }
  })
})

describe('tpl', () => {
  it('fills placeholders, repeats, and blanks unknown ones', () => {
    expect(tpl('Open until {time}', { time: '21:00' })).toBe('Open until 21:00')
    expect(tpl('{n} of {n}', { n: 3 })).toBe('3 of 3')
    expect(tpl('Hi {name}', {})).toBe('Hi ')
    expect(tpl('No placeholders', { x: 1 })).toBe('No placeholders')
  })
  it('does not interpret values as further placeholders or markup', () => {
    expect(tpl('Hi {name}', { name: '{time}<b>' })).toBe('Hi {time}<b>')
  })
})
