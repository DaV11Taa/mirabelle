'use client'
import { useEffect } from 'react'
import { reveal } from '@/lib/client/reveal'

/* Page-wide visual behaviour (no content): header glass/solid state, current-section highlight,
   scroll-in reveals, the slowly turning marks, and the hero parallax. All scroll and pointer work is
   batched into animation frames. */
export function PageEffects() {
  useEffect(() => {
    ;(window as Window & { __mb?: boolean }).__mb = true // cancels the "show everything" failsafe
    const root = document.documentElement
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fine = !calm && window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const top = document.querySelector<HTMLElement>('.top')
    const hero = document.querySelector<HTMLElement>('.hero')
    const sectionLinks = () => document.querySelectorAll<HTMLAnchorElement>('.top nav a[href^="#"], .bar a[href^="#"]')

    document.querySelectorAll('.rv').forEach((el) => reveal(el))

    const heroWatch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) sectionLinks().forEach((a) => a.removeAttribute('aria-current'))
        top?.classList.toggle('solid', !entry.isIntersecting)
      },
      { rootMargin: '-120px 0px 0px 0px' },
    )
    if (hero) heroWatch.observe(hero)

    const spy = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          sectionLinks().forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${e.target.id}`))
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    for (const id of ['menu', 'reviews', 'visit']) {
      const el = document.getElementById(id)
      if (el) spy.observe(el)
    }

    // Only the marks use the rotation, so set it on them rather than restyling the whole page.
    const marks = document.querySelectorAll<HTMLElement>('.mark, .vmark, .craft .mk')
    let scrollFrame = 0
    const onScroll = () => {
      if (scrollFrame) return
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        top?.classList.toggle('glass', window.scrollY > 16)
        if (!calm) marks.forEach((m) => m.style.setProperty('--r', `${window.scrollY * 0.06}deg`))
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    let moveFrame = 0
    let px = 0
    let py = 0
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth - 0.5) * 2
      py = (e.clientY / window.innerHeight - 0.5) * 2
      if (moveFrame) return
      moveFrame = requestAnimationFrame(() => {
        moveFrame = 0
        hero?.style.setProperty('--px', px.toFixed(3))
        hero?.style.setProperty('--py', py.toFixed(3))
      })
    }
    if (fine && hero) hero.addEventListener('pointermove', onMove)

    return () => {
      heroWatch.disconnect()
      spy.disconnect()
      window.removeEventListener('scroll', onScroll)
      hero?.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(scrollFrame)
      cancelAnimationFrame(moveFrame)
      root.classList.remove('themeswap')
    }
  }, [])
  return null
}
