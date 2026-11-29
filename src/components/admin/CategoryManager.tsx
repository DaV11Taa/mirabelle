'use client'
import { useEffect, useRef, useState } from 'react'
import { pick } from '@/lib/format'
import { tpl } from '@/lib/i18n/site'
import type { Category, Localized, Product } from '@/lib/schema'
import { deleteCategory, moveCategory, saveCategory } from '@/lib/server/actions/admin'
import { BiField, Icon, useAdmin, useRunAction } from './ui'

export function CategoryManager({ categories, products, onClose }: { categories: Category[]; products: Product[]; onClose: () => void }) {
  const { t, lang, confirm, toast } = useAdmin()
  const run = useRunAction()
  const dialog = useRef<HTMLDialogElement>(null)
  const [names, setNames] = useState<Record<string, Localized>>({})
  const [fresh, setFresh] = useState<Localized>({ ka: '', en: '' })
  const [freshError, setFreshError] = useState('')

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const close = () => {
    dialog.current?.close()
    onClose()
  }

  const save = async (c: Category) => {
    const name = names[c.id] ?? c.name
    if (!name.ka.trim()) return toast(t.form.errors.name, 'err')
    const result = await run(() => saveCategory({ ...c, name }))
    if (result.ok) setNames(({ [c.id]: _, ...rest }) => (void _, rest))
  }

  const add = async () => {
    if (!fresh.ka.trim()) return setFreshError(t.form.errors.name)
    setFreshError('')
    const result = await run(() => saveCategory({ name: fresh }))
    if (result.ok) setFresh({ ka: '', en: '' })
  }

  const remove = async (c: Category) => {
    if (products.some((p) => p.categoryId === c.id)) return toast(t.categories.notEmpty, 'err')
    if (!(await confirm(tpl(t.categories.deleteConfirm, { name: pick(c.name, lang) })))) return
    await run(() => deleteCategory(c.id))
  }

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="cm-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="sheet-head">
        <h2 id="cm-title">{t.categories.title}</h2>
        <button type="button" className="icon" onClick={close} aria-label={t.common.close}>
          <Icon name="close" />
        </button>
      </div>
      <div className="sheet-body">
        <ul className="plist">
          {categories.map((c, i) => {
            const name = names[c.id] ?? c.name
            const changed = names[c.id] !== undefined
            return (
              <li key={c.id} className="card">
                <BiField name={`cat-${c.id}`} label={t.categories.name} value={name} onChange={(v) => setNames((n) => ({ ...n, [c.id]: v }))} maxLength={60} required />
                <div className="pactions">
                  <button type="button" className="icon" aria-label={`${t.common.moveUp}: ${pick(c.name, lang)}`} disabled={i === 0} onClick={() => run(() => moveCategory(c.id, -1), { success: false })}>
                    <Icon name="up" />
                  </button>
                  <button type="button" className="icon" aria-label={`${t.common.moveDown}: ${pick(c.name, lang)}`} disabled={i === categories.length - 1} onClick={() => run(() => moveCategory(c.id, 1), { success: false })}>
                    <Icon name="down" />
                  </button>
                  <span className="spacer" />
                  <button type="button" className="b danger alt small" onClick={() => remove(c)}>
                    {t.common.delete}
                  </button>
                  <button type="button" className="b small" disabled={!changed} onClick={() => save(c)}>
                    {t.common.save}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
        <section className="sect" style={{ marginTop: '1.25rem' }}>
          <h3>{t.categories.add}</h3>
          <BiField name="newcat" label={t.categories.name} value={fresh} onChange={setFresh} errors={freshError ? { 'newcat.ka': freshError } : undefined} maxLength={60} required />
          <button type="button" className="b" onClick={add}>
            <Icon name="plus" />
            {t.categories.add}
          </button>
        </section>
      </div>
    </dialog>
  )
}
