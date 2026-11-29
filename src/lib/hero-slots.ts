/* The four hand-placed circles in the hero, taken from the original design (legacy/index.html `pos` arrays).
   x/y/size are in % / vw; the second set is for screens up to 1000px wide; k is the parallax strength.
   The owner only chooses which product sits in which slot. */
export interface HeroSlot {
  x: number
  y: number
  s: number
  x2: number
  y2: number
  s2: number
  k: number
}

export const HERO_SLOTS: Record<1 | 2 | 3 | 4, HeroSlot> = {
  1: { x: 56, y: 12, s: 30, x2: 30, y2: 4, s2: 56, k: 24 },
  2: { x: 36, y: 6, s: 16, x2: 2, y2: 44, s2: 30, k: 40 },
  3: { x: 84, y: 42, s: 14, x2: 68, y2: 50, s2: 30, k: 32 },
  4: { x: 46, y: 36, s: 13, x2: 38, y2: 62, s2: 26, k: 44 },
}
