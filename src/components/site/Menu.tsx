'use client'
import Image from 'next/image'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { reveal } from '@/lib/client/reveal'
import { REDUCED_MOTION, useMediaQuery } from '@/lib/client/use-media-query'
import { siteDict } from '@/lib/i18n/site'
import type { Lang } from '@/lib/schema'
import type { MenuItemView } from '@/lib/view'

/* The menu board: category filter, item list with arrow-key navigation, and the detail panel.
   On screens up to 1000px wide the detail opens under the selected item (as in the original). */

const NARROW = '(max-width: 1000px)'
const FINE_POINTER = '(hover: hover) and (pointer: fine)'

export function Menu({ lang, items, cats }: { lang: Lang; items: MenuItemView[]; cats: { id: string; label: string }[] }) {
  const t = siteDict[lang]
  const [cat, setCat] = useState('all')
  const [selId, setSelId] = useState(items[0]?.id ?? '')
  const narrow = useMediaQuery(NARROW)
  const calm = useMediaQuery(REDUCED_MOTION)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  // A new object on every request, so asking again for the item already shown still scrolls.
  const [scrollReq, setScrollReq] = useState<{ to: 'item' | 'board' } | null>(null)
  const handledReq = useRef<typeof scrollReq>(null)

  const visible = cat === 'all' ? items : items.filter((i) => i.catId === cat)
  const sel = visible.find((i) => i.id === selId) ?? visible[0]

  const select = useCallback((id: string, fromUser: boolean) => {
    setSelId(id)
    if (!fromUser) return
    try {
      history.replaceState(null, '', `#item-${id}`)
    } catch {
      /* ignore */
    }
    if (window.matchMedia(NARROW).matches) setScrollReq({ to: 'item' })
  }, [])

  // Scroll after the DOM reflects the new selection.
  useLayoutEffect(() => {
    if (!scrollReq || !sel || handledReq.current === scrollReq) return
    handledReq.current = scrollReq
    const behavior = calm ? 'auto' : 'smooth'
    if (scrollReq.to === 'item') {
      document.getElementById(`item-${sel.id}`)?.scrollIntoView({ behavior, block: 'start' })
      return
    }
    // Wide screens: bring the filters, the list and the whole photo into view under the sticky header.
    const cats = document.querySelector<HTMLElement>('#menu .cats')
    const board = document.querySelector<HTMLElement>('#menu .board')
    const panel = document.querySelector<HTMLElement>('#menu .detail')
    if (!cats || !board || !panel) return
    const gap = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const header = (document.querySelector('header.top')?.getBoundingClientRect().height ?? 0) + gap
    const top = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY
    const fits = panel.getBoundingClientRect().bottom - cats.getBoundingClientRect().top + header <= window.innerHeight
    window.scrollTo({ top: Math.max(0, (fits ? top(cats) : top(board)) - header), behavior })
  }, [scrollReq, sel, calm])

  // Links like #item-babka (hero circles, shared links) open that item.
  useEffect(() => {
    const fromHash = () => {
      const m = location.hash.match(/^#item-([\w-]+)$/)
      const hit = m && items.find((i) => i.id === m[1])
      if (!hit) return false
      setCat('all')
      setSelId(hit.id)
      setScrollReq({ to: window.matchMedia(NARROW).matches ? 'item' : 'board' })
      return true
    }
    // Handle in-page #item- links ourselves: one smooth scroll instead of the browser's jump plus ours.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href^="#item-"]')
      if (!a) return
      const href = a.getAttribute('href')!
      if (!items.some((i) => `#item-${i.id}` === href)) return
      e.preventDefault()
      history.pushState(null, '', href)
      fromHash()
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    document.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('hashchange', fromHash)
      document.removeEventListener('click', onClick)
    }
  }, [items])

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || !visible.length) return
    e.preventDefault()
    const i = Math.max(0, visible.findIndex((v) => v.id === sel?.id))
    const n =
      e.key === 'Home' ? 0 : e.key === 'End' ? visible.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length
    const next = visible[n]
    select(next.id, true)
    buttons.current.get(next.id)?.focus()
  }

  const showPair = (id: string) => {
    setCat('all')
    select(id, true)
  }

  if (!items.length) return <p className="intro">{t.menu.empty}</p>

  const detail = sel ? <Detail key={narrow ? `n-${sel.id}` : 'wide'} item={sel} lang={lang} calm={calm} onPair={showPair} /> : null

  return (
    <>
      <div className="cats rv" role="group" aria-label={t.menu.catsAria}>
        {[{ id: 'all', label: t.menu.all }, ...cats].map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === cat} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="board">
        <ul id="list" onKeyDown={onListKey}>
          {visible.map((p, i) => {
            const on = p.id === sel?.id
            return (
              <li key={p.id} id={`item-${p.id}`} className="rv" ref={(el) => reveal(el, i)}>
                <button
                  ref={(el) => {
                    if (el) buttons.current.set(p.id, el)
                    else buttons.current.delete(p.id)
                  }}
                  type="button"
                  className={`item${p.soldOut ? ' off' : ''}`}
                  aria-current={on}
                  tabIndex={on ? 0 : -1}
                  onClick={() => select(p.id, true)}
                >
                  <b>{p.name}</b>
                  <i />
                  <span>{p.soldOut ? t.menu.soldOut : p.price}</span>
                </button>
                {narrow && on && detail}
              </li>
            )
          })}
        </ul>
        {!narrow && detail}
      </div>
    </>
  )
}

function Detail({ item, lang, calm, onPair }: { item: MenuItemView; lang: Lang; calm: boolean; onPair: (id: string) => void }) {
  const t = siteDict[lang]
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const fine = useMediaQuery(FINE_POINTER) && !calm
  const [loadedSrc, setLoadedSrc] = useState(item.image?.src ?? '')
  const first = useRef(true)

  // Replay the swap animation when the item changes (keeps the live region in place for screen readers).
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = root.current
    if (!el) return
    el.classList.remove('swap')
    void el.offsetWidth
    el.classList.add('swap')
  }, [item.id])

  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    if (!fine || !stage.current) return
    const r = stage.current.getBoundingClientRect()
    stage.current.style.setProperty('--tx', String(((e.clientX - r.left) / r.width) * 2 - 1))
    stage.current.style.setProperty('--ty', String(((e.clientY - r.top) / r.height) * 2 - 1))
  }
  const untilt = () => {
    stage.current?.style.setProperty('--tx', '0')
    stage.current?.style.setProperty('--ty', '0')
  }

  const loading = item.image !== null && loadedSrc !== item.image.src

  return (
    <div className="detail rv swap" ref={(el) => { root.current = el; reveal(el) }}>
      <div className="stage" ref={stage} onPointerMove={tilt} onPointerLeave={untilt}>
        {item.badge && <span className="badge">{item.badge}</span>}
        {item.soldOut && <span className="badge badge-bl">{t.menu.soldOut}</span>}
        <figure className={`arch${loading ? ' skel' : ''}`}>
          {item.image ? (
            <Image
              key={item.image.src}
              src={item.image.src}
              alt={item.image.alt}
              fill
              sizes="(max-width: 1000px) 300px, 24vw"
              style={{ objectPosition: item.image.focus }}
              onLoad={() => setLoadedSrc(item.image!.src)}
              onError={() => setLoadedSrc(item.image!.src)}
            />
          ) : (
            <svg className="ph" aria-hidden="true">
              <use href="#mark" />
            </svg>
          )}
        </figure>
        <svg className="seal" viewBox="0 0 120 120" aria-hidden="true">
          <circle className="s-bg" cx="60" cy="60" r="58" />
          <g className="ring">
            <path id="sp" d="M16,60a44,44 0 1,1 88,0a44,44 0 1,1 -88,0" fill="none" />
            <text>
              <textPath href="#sp" textLength="270" lengthAdjust="spacing">
                {t.menu.seal}
              </textPath>
            </text>
          </g>
          <text className="sealp" x="60" y="68" textAnchor="middle">
            {item.price}
          </text>
        </svg>
      </div>
      <div className="txt" aria-live="polite">
        <h3>{item.name}</h3>
        {item.desc && <p>{item.desc}</p>}
        {item.soldOut && <p className="soldout">{t.menu.soldOutToday}</p>}
        {item.facts.length > 0 && (
          <dl>
            {item.facts.map((f) => (
              <div key={f.label} style={{ display: 'contents' }}>
                <dt>{f.label}</dt>
                <dd>
                  {f.pairId ? (
                    <button type="button" className="plink" onClick={() => onPair(f.pairId!)}>
                      {f.value}
                    </button>
                  ) : (
                    f.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  )
}
