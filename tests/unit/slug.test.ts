import { describe, expect, it } from 'vitest'
import seed from '@/data/seed.json'
import { slug } from '@/lib/schema'
import { slugify, uniqueSlug } from '@/lib/slug'

describe('slugify', () => {
  it.each([
    ['Butter croissant', 'butter-croissant'],
    ['  Café crème  ', 'cafe-creme'],
    ['ხაჭაპური', 'khachapuri'],
    ['ჩურჩხელა', 'churchkhela'],
    ['ღვინო & ყველი', 'ghvino-qveli'],
    ['100% rye', '100-rye'],
    ['---', ''],
    ['🍰', ''],
  ])('%s → %s', (input, expected) => {
    expect(slugify(input)).toBe(expected)
  })
  it('transliterates every Georgian letter', () => {
    const alphabet = 'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ'
    expect(slugify(alphabet)).toMatch(/^[a-z]+$/)
  })
  it('caps the length at 50 without a trailing hyphen', () => {
    const s = slugify('word '.repeat(30))
    expect(s.length).toBeLessThanOrEqual(50)
    expect(s).not.toMatch(/-$/)
  })
  it('produces valid IDs for every seed product name', () => {
    for (const p of seed.products) {
      expect(slug.safeParse(slugify(p.name.en)).success, p.name.en).toBe(true)
      expect(slug.safeParse(slugify(p.name.ka)).success, p.name.ka).toBe(true)
    }
  })
})

describe('uniqueSlug', () => {
  it('numbers duplicates and uses the fallback for unusable names', () => {
    expect(uniqueSlug('Babka', new Set())).toBe('babka')
    expect(uniqueSlug('Babka', new Set(['babka']))).toBe('babka-2')
    expect(uniqueSlug('!', new Set(), 'category')).toBe('category')
    expect(uniqueSlug('!', new Set(['category']), 'category')).toBe('category-2')
    expect(uniqueSlug('x', new Set())).toBe('item') // a single character is too short
  })
})
