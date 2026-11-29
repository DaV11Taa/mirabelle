'use client'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { pick } from '@/lib/format'
import { siteDict, tpl } from '@/lib/i18n/site'
import {
  ALLERGENS,
  BADGES,
  productInputSchema,
  type Allergen,
  type Badge,
  type Category,
  type Localized,
  type Product,
  type ProductImage,
} from '@/lib/schema'
import { deleteProduct, saveProduct } from '@/lib/server/actions/admin'
import { PhotoField } from './PhotoField'
import { BiField, ErrorSummary, Icon, useAdmin, useRunAction, useUnsavedWarning, type FieldErrors } from './ui'

interface Draft {
  id?: string
  name: Localized
  desc: Localized
  notes: Localized
  unit: Localized
  size: Localized
  ingredients: Localized
  alt: Localized
  pairNote: Localized
  pairId: string | null
  categoryId: string
  price: string
  badge: Badge | null
  available: boolean
  visible: boolean
  allergens: Allergen[]
  image: ProductImage | null
  focus: { x: number; y: number }
  heroSlot: number | null
}

const empty = (): Localized => ({ ka: '', en: '' })

function toDraft(p: Product | null, categories: Category[]): Draft {
  if (!p) {
    return {
      name: empty(), desc: empty(), notes: empty(), unit: empty(), size: empty(), ingredients: empty(), alt: empty(), pairNote: empty(),
      pairId: null, categoryId: categories[0]?.id ?? '', price: '', badge: null, available: true, visible: true,
      allergens: [], image: null, focus: { x: 50, y: 50 }, heroSlot: null,
    }
  }
  const { order: _order, price, ...rest } = p
  void _order
  return { ...rest, price: price === null ? '' : String(price) }
}

/** "4,50" or "4.5" → 4.5; empty → null; anything else → NaN. */
const parsePrice = (s: string) => (s.trim() === '' ? null : Number(s.trim().replace(',', '.')))

export function ProductEditor({
  product,
  categories,
  products,
  onClose,
}: {
  product: Product | null
  categories: Category[]
  products: Product[]
  onClose: () => void
}) {
  const { t, lang, confirm } = useAdmin()
  const run = useRunAction()
  const dialog = useRef<HTMLDialogElement>(null)
  const initial = useMemo(() => toDraft(product, categories), [product, categories])
  const [draft, setDraft] = useState<Draft>(initial)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const site = siteDict[lang]
  useUnsavedWarning(dirty)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  const requestClose = async () => {
    if (dirty && !(await confirm(t.common.unsaved, t.common.close))) return
    dialog.current?.close()
    onClose()
  }

  const messageFor = (path: string) =>
    path.startsWith('name') ? t.form.errors.name
      : path === 'categoryId' ? t.form.errors.category
        : path === 'price' ? t.form.errors.price
          : path.startsWith('alt') ? t.form.errors.alt
            : t.form.errors.generic

  const validate = () => {
    const price = parsePrice(draft.price)
    const next: FieldErrors = {}
    if (Number.isNaN(price)) next.price = t.form.errors.price
    const candidate = { ...draft, id: draft.id ?? 'new-item', order: 0, price: Number.isNaN(price) ? null : price }
    const parsed = productInputSchema.safeParse(candidate)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.')
        const key = path.startsWith('name') ? 'name.ka' : path.startsWith('alt') ? 'alt.ka' : path
        next[key] ??= messageFor(path)
      }
    }
    return { next, candidate }
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    const { next, candidate } = validate()
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    const { id, ...rest } = candidate
    const result = await run(() => saveProduct(draft.id ? candidate : rest))
    setSaving(false)
    if (result.ok) {
      dialog.current?.close()
      onClose()
    } else if (result.error.startsWith('invalid:')) {
      const path = result.error.slice('invalid:'.length)
      setErrors({ [path.startsWith('name') ? 'name.ka' : path]: messageFor(path) })
    }
    void id
  }

  const remove = async () => {
    if (!draft.id) return
    if (!(await confirm(tpl(t.products.deleteConfirm, { name: draft.name.ka })))) return
    const result = await run(() => deleteProduct(draft.id!))
    if (result.ok) {
      dialog.current?.close()
      onClose()
    }
  }

  const others = products.filter((p) => p.id !== draft.id)
  const err = (key: string) => (errors[key] ? { 'aria-invalid': true as const, 'aria-describedby': `f-${key}-err` } : {})
  const errLine = (key: string) =>
    errors[key] ? (
      <p className="ferr" id={`f-${key}-err`}>
        {errors[key]}
      </p>
    ) : null

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="pe-title"
      onCancel={(e) => {
        e.preventDefault()
        requestClose()
      }}
    >
      <form onSubmit={onSubmit} noValidate>
        <div className="sheet-head">
          <h2 id="pe-title">{draft.id ? t.form.titleEdit : t.form.titleNew}</h2>
          <button type="button" className="icon" onClick={requestClose} aria-label={t.common.close}>
            <Icon name="close" />
          </button>
        </div>
        <div className="sheet-body">
          <ErrorSummary errors={errors} title={t.form.errors.generic} />

          <section className="sect">
            <h3>{t.form.photo}</h3>
            <PhotoField
              image={draft.image}
              focus={draft.focus}
              nameHint={draft.id ?? (draft.name.en || draft.name.ka)}
              onImage={(img) => set('image', img)}
              onFocus={(f) => set('focus', f)}
            />
            {draft.image && <div style={{ marginTop: '1rem' }}><BiField name="alt" label={t.form.alt} value={draft.alt} onChange={(v) => set('alt', v)} errors={errors} maxLength={160} required /></div>}
          </section>

          <section className="sect">
            <h3>{t.form.sectionText}</h3>
            <BiField name="name" label={t.form.name} value={draft.name} onChange={(v) => set('name', v)} errors={errors} maxLength={80} required />
            <BiField name="desc" label={t.form.desc} value={draft.desc} onChange={(v) => set('desc', v)} multiline maxLength={400} />
            <BiField name="notes" label={t.form.notes} value={draft.notes} onChange={(v) => set('notes', v)} maxLength={120} />
          </section>

          <section className="sect">
            <h3>{t.form.sectionDetails}</h3>
            <div className="row2">
              <div className="field">
                <label htmlFor="f-categoryId">{t.form.category}</label>
                <select id="f-categoryId" value={draft.categoryId} onChange={(e) => set('categoryId', e.target.value)} {...err('categoryId')}>
                  {!draft.categoryId && <option value="">{t.form.chooseCategory}</option>}
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {pick(c.name, lang)}
                    </option>
                  ))}
                </select>
                {errLine('categoryId')}
              </div>
              <div className="field">
                <label htmlFor="f-price">{t.form.price}</label>
                <input id="f-price" type="text" inputMode="decimal" autoComplete="off" value={draft.price} onChange={(e) => set('price', e.target.value)} aria-describedby={errors.price ? 'f-price-err' : 'f-price-hint'} aria-invalid={errors.price ? true : undefined} />
                <p className="hint" id="f-price-hint">
                  {t.form.priceHint}
                </p>
                {errLine('price')}
              </div>
            </div>
            <BiField name="unit" label={t.form.unit} value={draft.unit} onChange={(v) => set('unit', v)} maxLength={60} />
            <BiField name="size" label={t.form.size} value={draft.size} onChange={(v) => set('size', v)} maxLength={60} />
            <BiField name="ingredients" label={t.form.ingredients} value={draft.ingredients} onChange={(v) => set('ingredients', v)} multiline maxLength={300} />
            <fieldset>
              <legend className="label">{t.form.allergens}</legend>
              <div className="checks" style={{ marginTop: '.4rem' }}>
                {ALLERGENS.map((a) => (
                  <label key={a} className="chk">
                    <input
                      type="checkbox"
                      checked={draft.allergens.includes(a)}
                      onChange={(e) => set('allergens', e.target.checked ? [...draft.allergens, a] : draft.allergens.filter((x) => x !== a))}
                    />
                    {site.allergens[a]}
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          <section className="sect">
            <h3>{t.form.sectionShow}</h3>
            <div className="row2">
              <div className="field">
                <label htmlFor="f-pairId">{t.form.pair}</label>
                <select id="f-pairId" value={draft.pairId ?? ''} onChange={(e) => set('pairId', e.target.value || null)}>
                  <option value="">{t.form.pairNone}</option>
                  {others.map((p) => (
                    <option key={p.id} value={p.id}>
                      {pick(p.name, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-badge">{t.form.badge}</label>
                <select id="f-badge" value={draft.badge ?? ''} onChange={(e) => set('badge', (e.target.value || null) as Badge | null)}>
                  <option value="">{t.form.badgeNone}</option>
                  {BADGES.map((b) => (
                    <option key={b} value={b}>
                      {site.badges[b]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {!draft.pairId && <BiField name="pairNote" label={t.form.pairNote} value={draft.pairNote} onChange={(v) => set('pairNote', v)} maxLength={60} />}
            <div className="field">
              <label htmlFor="f-heroSlot">{t.form.hero}</label>
              <select id="f-heroSlot" value={draft.heroSlot ?? ''} onChange={(e) => set('heroSlot', e.target.value ? Number(e.target.value) : null)} aria-describedby="f-heroSlot-hint">
                <option value="">{t.form.heroNone}</option>
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {tpl(t.form.heroSlot, { n })}
                  </option>
                ))}
              </select>
              <p className="hint" id="f-heroSlot-hint">
                {t.form.heroHint}
              </p>
            </div>
            <div className="checks">
              <label className="chk">
                <input type="checkbox" checked={draft.available} onChange={(e) => set('available', e.target.checked)} />
                {t.products.available}
              </label>
              <label className="chk">
                <input type="checkbox" checked={draft.visible} onChange={(e) => set('visible', e.target.checked)} />
                {t.products.visible}
              </label>
            </div>
          </section>
        </div>
        <div className="sheet-foot">
          {draft.id && (
            <button type="button" className="b danger alt grow" onClick={remove}>
              {t.form.deleteProduct}
            </button>
          )}
          <button type="button" className="b alt" onClick={requestClose}>
            {t.common.cancel}
          </button>
          <button type="submit" className="b" aria-disabled={saving}>
            {saving ? t.common.saving : t.common.save}
          </button>
        </div>
      </form>
    </dialog>
  )
}
