'use client'
import Image from 'next/image'
import { useMemo, useState } from 'react'
import { formatPrice, pick } from '@/lib/format'
import { siteDict, tpl } from '@/lib/i18n/site'
import { imageSrc } from '@/lib/images'
import type { Category, Product } from '@/lib/schema'
import { getProductForEdit, moveProduct, setProductFlag } from '@/lib/server/actions/admin'
import { CategoryManager } from './CategoryManager'
import { ProductEditor } from './ProductEditor'
import { Icon, Switch, useAdmin, useRunAction } from './ui'

type Flag = 'available' | 'visible'

export function ProductsManager({ products, categories }: { products: Product[]; categories: Category[] }) {
  const { t, lang } = useAdmin()
  const run = useRunAction()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [managingCats, setManagingCats] = useState(false)
  /* Optimistic toggles. Each pending value remembers the stored value it was based on, and is shown
     until the refreshed product data arrives (the stored value changes). Clearing it as soon as the
     save finished briefly showed the old value, and a quick second tap then re-saved the old state. */
  const [pending, setPending] = useState<Record<string, { value: boolean; base: boolean }>>({})
  const shownFlag = (p: Product, field: Flag) => {
    const entry = pending[`${p.id}:${field}`]
    return entry && entry.base === p[field] ? entry.value : p[field]
  }

  const q = query.trim().toLowerCase()
  const matches = (p: Product) => !q || `${p.name.ka} ${p.name.en}`.toLowerCase().includes(q)
  const groups = useMemo(() => {
    const known = new Set(categories.map((c) => c.id))
    const list = categories.map((c) => ({ id: c.id, label: pick(c.name, lang), items: products.filter((p) => p.categoryId === c.id) }))
    const orphans = products.filter((p) => !known.has(p.categoryId))
    if (orphans.length) list.push({ id: '_none', label: t.products.noCategory, items: orphans })
    return list
  }, [categories, products, lang, t])

  const toggle = async (p: Product, field: Flag, value: boolean) => {
    const key = `${p.id}:${field}`
    setPending((all) => ({ ...all, [key]: { value, base: p[field] } }))
    const result = await run(() => setProductFlag(p.id, field, value))
    if (!result.ok) {
      setPending((all) => {
        const next = { ...all }
        delete next[key]
        return next
      })
    }
  }

  /* The editor opens from the product as stored right now (the list can be a moment behind after a save),
     plus any switch change still on its way. Otherwise saving the form could undo the previous save. */
  const [opening, setOpening] = useState<string | null>(null)
  const edit = async (p: Product) => {
    if (opening) return
    setOpening(p.id)
    const result = await run(() => getProductForEdit(p.id), { success: false, refresh: false })
    setOpening(null)
    if (!result.ok) return
    const fresh = result.data
    setEditing({ ...fresh, available: shownFlag(fresh, 'available'), visible: shownFlag(fresh, 'visible') })
  }

  const shown = groups.map((g) => ({ ...g, items: g.items.filter(matches) })).filter((g) => g.items.length || !q)
  const total = shown.reduce((n, g) => n + g.items.length, 0)

  return (
    <>
      <div className="a-head">
        <h1>{t.products.title}</h1>
        <div className="pactions">
          <button type="button" className="b alt" onClick={() => setManagingCats(true)}>
            {t.products.manageCategories}
          </button>
          <button type="button" className="b" onClick={() => setEditing('new')} disabled={!categories.length}>
            <Icon name="plus" />
            {t.products.add}
          </button>
        </div>
      </div>
      <div className="field search">
        <label htmlFor="psearch">{t.products.search}</label>
        <input id="psearch" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
      </div>

      {!products.length && <p className="empty card">{t.products.empty}</p>}
      {products.length > 0 && total === 0 && <p className="empty card">{t.products.noMatch}</p>}

      {shown.map((g) => (
        <section key={g.id} aria-labelledby={`g-${g.id}`}>
          <h2 className="group" id={`g-${g.id}`}>
            {g.label}
          </h2>
          <ul className="plist">
            {g.items.map((p, i) => {
              const available = shownFlag(p, 'available')
              const visible = shownFlag(p, 'visible')
              const name = p.name.ka
              return (
                <li key={p.id} className={`prow${visible ? '' : ' off'}`}>
                  <div className="thumb">
                    {p.image ? (
                      <Image src={imageSrc(p.image)} alt="" width={p.image.width} height={p.image.height} sizes="(min-width: 1440px) 3.9vw, 56px" style={{ objectPosition: `${p.focus.x}% ${p.focus.y}%` }} />
                    ) : (
                      <svg aria-hidden="true">
                        <use href="#mark" />
                      </svg>
                    )}
                  </div>
                  <div className="pmain">
                    <h3 className="pname">
                      {name}
                      {p.name.en ? <small lang="en">{p.name.en}</small> : <span className="tag warn">{t.common.missingEn}</span>}
                    </h3>
                    <p className="pmeta">
                      {p.price === null ? t.products.noPrice : formatPrice(p.price, lang)}
                      {p.badge && <> · {siteDict[lang].badges[p.badge]}</>}
                      {p.heroSlot && <> · {tpl(t.form.heroSlot, { n: p.heroSlot })}</>}
                    </p>
                    <div className="toggles">
                      <Switch checked={available} onChange={(v) => toggle(p, 'available', v)} label={t.products.available} />
                      <Switch checked={visible} onChange={(v) => toggle(p, 'visible', v)} label={t.products.visible} />
                    </div>
                    <div className="tools">
                      <button type="button" className="icon" aria-label={`${t.common.moveUp}: ${name}`} disabled={i === 0 || !!q} onClick={() => run(() => moveProduct(p.id, -1), { success: false })}>
                        <Icon name="up" />
                      </button>
                      <button type="button" className="icon" aria-label={`${t.common.moveDown}: ${name}`} disabled={i === g.items.length - 1 || !!q} onClick={() => run(() => moveProduct(p.id, 1), { success: false })}>
                        <Icon name="down" />
                      </button>
                      <button type="button" className="b alt small" aria-label={`${t.common.edit}: ${name}`} aria-busy={opening === p.id} onClick={() => edit(p)}>
                        <Icon name="edit" />
                        {opening === p.id ? t.common.loading : t.common.edit}
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {editing && (
        <ProductEditor
          key={editing === 'new' ? 'new' : editing.id}
          product={editing === 'new' ? null : editing}
          categories={categories}
          products={products}
          onClose={() => setEditing(null)}
        />
      )}
      {managingCats && <CategoryManager categories={categories} products={products} onClose={() => setManagingCats(false)} />}
    </>
  )
}
