import { describe, expect, it } from 'vitest'
import { formatDate, formatDecimal, formatPrice, hoursLines, pick } from '@/lib/format'
import type { DayHours } from '@/lib/schema'

const NBSP = ' '

describe('pick (language with fallback)', () => {
  it('returns the requested language', () => {
    expect(pick({ ka: 'პური', en: 'Bread' }, 'en')).toBe('Bread')
    expect(pick({ ka: 'პური', en: 'Bread' }, 'ka')).toBe('პური')
  })
  it('falls back to Georgian when English is empty, and to English when Georgian is', () => {
    expect(pick({ ka: 'პური', en: '' }, 'en')).toBe('პური')
    expect(pick({ ka: '', en: 'Bread' }, 'ka')).toBe('Bread')
  })
  it('gives an empty string for missing values', () => {
    expect(pick(undefined, 'en')).toBe('')
    expect(pick({ ka: '', en: '' }, 'ka')).toBe('')
  })
})

describe('numbers and prices', () => {
  it('uses a decimal point in English and a comma in Georgian', () => {
    expect(formatDecimal(4.25, 2, 'en')).toBe('4.25')
    expect(formatDecimal(4.25, 2, 'ka')).toBe('4,25')
    expect(formatDecimal(4.666, 1, 'en')).toBe('4.7')
  })
  it('shows whole prices without decimals and others with two', () => {
    expect(formatPrice(12, 'en')).toBe(`12${NBSP}₾`)
    expect(formatPrice(0, 'en')).toBe(`0${NBSP}₾`)
    expect(formatPrice(3.1, 'ka')).toBe(`3,10${NBSP}₾`)
  })
  it('keeps the amount and ₾ together with a non-breaking space', () => {
    expect(formatPrice(4.5, 'en')).not.toContain(' ')
    expect(formatPrice(4.5, 'en')).toContain(NBSP)
  })
})

describe('dates (Tbilisi time, same text on server and browser)', () => {
  it.each([
    ['2026-01-01T00:00:00Z', 'en', '1 Jan 2026'],
    ['2025-12-31T20:00:00Z', 'en', '1 Jan 2026'], // already New Year in Tbilisi (UTC+4)
    ['2025-12-31T19:59:00Z', 'en', '31 Dec 2025'],
    ['2026-05-09T12:00:00Z', 'ka', '9 მაი. 2026'],
  ] as const)('%s in %s → %s', (iso, lang, expected) => {
    expect(formatDate(iso, lang)).toBe(expected)
  })
  it('has a month name for every month in both languages', () => {
    for (let m = 0; m < 12; m++) {
      const iso = new Date(Date.UTC(2026, m, 15, 12)).toISOString()
      expect(formatDate(iso, 'en')).toMatch(/^15 [A-Z][a-z]{2} 2026$/)
      expect(formatDate(iso, 'ka')).toMatch(/^15 \S+\. 2026$/)
    }
  })
})

describe('opening hours text', () => {
  const day = (open: string, close: string) => ({ open, close })
  it('shows late-night hours as they are', () => {
    expect(hoursLines(Array(7).fill(day('18:00', '02:00')), 'en')).toEqual(['Every day, 18:00 – 02:00'])
  })
  it('writes a single closed day on its own line', () => {
    const hours: DayHours[] = [null, ...Array(6).fill(day('09:00', '18:00'))]
    expect(hoursLines(hours, 'en')).toEqual(['Monday: Closed', 'Tuesday – Sunday: 09:00 – 18:00'])
  })
  it('handles every day closed', () => {
    expect(hoursLines(Array(7).fill(null), 'en')).toEqual(['Monday – Sunday: Closed'])
  })
})
