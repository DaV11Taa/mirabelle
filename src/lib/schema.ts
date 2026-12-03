import { z } from 'zod'

/* One set of schemas validates admin forms in the browser, every Server Action on the server,
   and every document read from Firestore (so a hand-edited document can't break the site). */

export const LANGS = ['ka', 'en'] as const
export type Lang = (typeof LANGS)[number]
export const isLang = (v: unknown): v is Lang => v === 'ka' || v === 'en'

export const BADGES = ['signature', 'seasonal', 'limited'] as const
export type Badge = (typeof BADGES)[number]

// The 14 allergens food businesses are commonly asked to declare.
export const ALLERGENS = [
  'gluten', 'milk', 'eggs', 'nuts', 'peanuts', 'sesame', 'soy',
  'fish', 'crustaceans', 'molluscs', 'mustard', 'celery', 'sulphites', 'lupin',
] as const
export type Allergen = (typeof ALLERGENS)[number]

const text = (max: number) => z.string().trim().max(max)

/** Text in both languages; English may be empty and falls back to Georgian on the site. */
export const localized = (max: number) => z.object({ ka: text(max).default(''), en: text(max).default('') })
/** Same, but the Georgian version is required. */
export const requiredLocalized = (max: number) => z.object({ ka: text(max).min(1), en: text(max).default('') })
export type Localized = { ka: string; en: string }

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const dayHoursSchema = z.object({ open: time, close: time }).nullable()
export type DayHours = z.infer<typeof dayHoursSchema>

const optionalUrl = z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).default('')
const optionalEmail = z.union([z.literal(''), z.email()]).default('')

export const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,58}[a-z0-9]$/)

export const settingsSchema = z.object({
  name: text(60).min(1),
  tagline: localized(160),
  about: localized(2000),
  street: requiredLocalized(120),
  city: requiredLocalized(60),
  postalCode: text(12).default(''),
  phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/),
  phoneDisplay: text(30).min(1),
  /** Monday first; null = closed that day. */
  hours: z.array(dayHoursSchema).length(7),
  social: z
    .object({ instagram: optionalUrl, facebook: optionalUrl, tiktok: optionalUrl })
    .default({ instagram: '', facebook: '', tiktok: '' }),
  mapsUrl: optionalUrl,
  googleReviewUrl: optionalUrl,
  /** Public contact address used for Waitline follow-up and direct orders. */
  ownerEmail: optionalEmail,
  geo: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable().default(null),
})
export type SiteSettings = z.infer<typeof settingsSchema>

export const waitlineEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254))
export type WaitlineSignup = { id: string; email: string; lang: Lang; createdAt: string }

export const categorySchema = z.object({
  id: slug,
  name: requiredLocalized(60),
  order: z.number().int(),
})
export type Category = z.infer<typeof categorySchema>

export const imageSchema = z.object({
  /** Cloudinary public ID, or a local path starting with "/" in demo mode. */
  publicId: z.string().regex(/^[\w\-/.]{1,200}$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  version: z.number().int().nonnegative().optional(),
})
export type ProductImage = z.infer<typeof imageSchema>

export const productSchema = z.object({
  id: slug,
  name: requiredLocalized(80),
  desc: localized(400),
  notes: localized(120),
  unit: localized(60),
  size: localized(60),
  ingredients: localized(300),
  alt: localized(160),
  /** Free-text pairing when the match isn't on the menu (e.g. "salted butter"). */
  pairNote: localized(60),
  pairId: slug.nullable().default(null),
  categoryId: slug,
  price: z
    .number()
    .min(0)
    .max(10000)
    .transform((v) => Math.round(v * 100) / 100)
    .nullable(),
  badge: z.enum(BADGES).nullable().default(null),
  available: z.boolean().default(true),
  visible: z.boolean().default(true),
  allergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).default([]),
  image: imageSchema.nullable().default(null),
  focus: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).default({ x: 50, y: 50 }),
  heroSlot: z.number().int().min(1).max(4).nullable().default(null),
  order: z.number().int(),
})
/** Stricter rules for saving from the admin page: a photo needs a description (for blind visitors and Google). */
export const productInputSchema = productSchema.superRefine((p, ctx) => {
  if (p.image && !p.alt.ka) ctx.addIssue({ code: 'custom', path: ['alt', 'ka'], message: 'Describe the photo' })
})
export type Product = z.infer<typeof productSchema>
export type ProductInput = z.input<typeof productSchema>

export const REVIEW_STATUSES = ['pending', 'published', 'hidden'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

/** What a visitor sends. Same limits as the original form (legacy/index.html L368–372). */
export const reviewInputSchema = z.object({
  name: z
    .string()
    .transform((s) => s.replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(2).max(40).regex(/^[^<>\u0000-\u001f]*$/)),
  rating: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().min(5).max(500),
})
export type ReviewInput = z.infer<typeof reviewInputSchema>

export interface Review {
  id: string
  name: string
  rating: number
  text: string
  lang: Lang
  status: ReviewStatus
  /** ISO timestamp */
  createdAt: string
}

export interface ReviewStats {
  total: number
  avg: number
  /** Counts for 5, 4, 3, 2, 1 stars. */
  dist: [number, number, number, number, number]
}

export interface PublicData {
  site: SiteSettings
  categories: Category[]
  /** Visible products, in menu order. */
  products: Product[]
  /** Published reviews, newest first (capped). */
  reviews: Review[]
  stats: ReviewStats
  year: number
}

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string }
